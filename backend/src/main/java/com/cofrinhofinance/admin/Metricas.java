package com.cofrinhofinance.admin;

import java.sql.Date;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.config.AppProperties;
import com.cofrinhofinance.email.ContadorDeEmails;

/**
 * Números do Admin. Tudo agregado (contagens), lido só de owner, acesso_diario, evento e
 * email_enviado: nenhuma consulta daqui toca em conta, lançamento, valor ou categoria.
 *
 * <p>Ativo num dia = usou o app naquele dia (qualquer pedido com sessão válida).
 * Retenção de 7 (30) dias = teve algum acesso no 7º (30º) dia depois do cadastro ou depois.
 */
@Service
public class Metricas {

    /** Limite diário do plano grátis do Brevo. */
    public static final int LIMITE_EMAILS_DIA = 300;

    public enum Periodo {
        D7(7), M1(30), M3(91), A1(365);

        final int dias;

        Periodo(int dias) {
            this.dias = dias;
        }

        public static Periodo de(String s) {
            return switch (s == null ? "" : s.toUpperCase()) {
                case "7D" -> D7;
                case "3M" -> M3;
                case "1A" -> A1;
                default -> M1;
            };
        }
    }

    public record Numeros(int usuarios, int novos7, int ativosHoje, int ativos7, int ativos30) {
    }

    /** Um dia (ou a semana que começa em {@code inicio}, na segunda-feira). */
    public record Ponto(LocalDate inicio, int cadastros, int cadastrosEmail, int cadastrosGoogle, int ativos, int logins) {
    }

    public record Etapa(String chave, String nome, int pessoas) {
    }

    public record Coorte(LocalDate semana, int cadastros, int elegiveis7, int voltaram7, int elegiveis30, int voltaram30) {
    }

    public record Emails(int hoje, int limite) {
    }

    public record Painel(String periodo, LocalDate de, LocalDate ate, Numeros numeros, List<Ponto> porDia,
                         List<Ponto> porSemana, List<Etapa> funil, List<Coorte> retencao, Emails emails) {
    }

    private final JdbcTemplate jdbc;
    private final AppProperties props;
    private final ContadorDeEmails emails;
    private final Clock clock;

    Metricas(JdbcTemplate jdbc, AppProperties props, ContadorDeEmails emails, Clock clock) {
        this.jdbc = jdbc;
        this.props = props;
        this.emails = emails;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Painel painel(String periodoPedido) {
        Periodo periodo = Periodo.de(periodoPedido);
        LocalDate hoje = LocalDate.now(clock);
        LocalDate de = hoje.minusDays(periodo.dias - 1L);
        return new Painel(rotulo(periodo), de, hoje, numeros(hoje), porDia(de, hoje), porSemana(de, hoje),
                funil(), retencao(hoje), new Emails(emails.hoje(), LIMITE_EMAILS_DIA));
    }

    private static String rotulo(Periodo p) {
        return switch (p) {
            case D7 -> "7D";
            case M1 -> "1M";
            case M3 -> "3M";
            case A1 -> "1A";
        };
    }

    private String zona() {
        return props.timezone().getId();
    }

    private Numeros numeros(LocalDate hoje) {
        int usuarios = contar("SELECT count(*) FROM owner");
        int novos7 = contar("SELECT count(*) FROM owner WHERE (criado_em AT TIME ZONE ?)::date >= ?",
                zona(), Date.valueOf(hoje.minusDays(6)));
        return new Numeros(usuarios, novos7, ativosDesde(hoje), ativosDesde(hoje.minusDays(6)),
                ativosDesde(hoje.minusDays(29)));
    }

    private int ativosDesde(LocalDate dia) {
        return contar("SELECT count(DISTINCT owner_id) FROM acesso_diario WHERE dia >= ?", Date.valueOf(dia));
    }

    private List<Ponto> porDia(LocalDate de, LocalDate ate) {
        return serie(de, ate, "day", 1);
    }

    private List<Ponto> porSemana(LocalDate de, LocalDate ate) {
        LocalDate segunda = de.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        return serie(segunda, ate, "week", 7);
    }

    /** Preenche os dias (semanas) sem nada com zero, para o gráfico não pular. */
    private List<Ponto> serie(LocalDate de, LocalDate ate, String unidade, int passo) {
        Map<LocalDate, int[]> m = new HashMap<>();
        jdbc.query("""
                SELECT date_trunc('%1$s', (em AT TIME ZONE ?))::date AS b,
                       count(*) FILTER (WHERE tipo = 'CADASTRO') AS c,
                       count(*) FILTER (WHERE tipo = 'CADASTRO' AND detalhe = 'EMAIL') AS ce,
                       count(*) FILTER (WHERE tipo = 'CADASTRO' AND detalhe = 'GOOGLE') AS cg,
                       count(*) FILTER (WHERE tipo = 'LOGIN') AS l
                FROM evento
                WHERE tipo IN ('CADASTRO', 'LOGIN') AND (em AT TIME ZONE ?)::date BETWEEN ? AND ?
                GROUP BY 1""".formatted(unidade),
                rs -> {
                    int[] v = m.computeIfAbsent(rs.getDate("b").toLocalDate(), k -> new int[5]);
                    v[0] = rs.getInt("c");
                    v[1] = rs.getInt("ce");
                    v[2] = rs.getInt("cg");
                    v[4] = rs.getInt("l");
                },
                zona(), zona(), Date.valueOf(de), Date.valueOf(ate));
        jdbc.query("""
                SELECT date_trunc('%1$s', dia)::date AS b, count(DISTINCT owner_id) AS a
                FROM acesso_diario WHERE dia BETWEEN ? AND ? GROUP BY 1""".formatted(unidade),
                rs -> {
                    m.computeIfAbsent(rs.getDate("b").toLocalDate(), k -> new int[5])[3] = rs.getInt("a");
                },
                Date.valueOf(de), Date.valueOf(ate));
        List<Ponto> pontos = new ArrayList<>();
        for (LocalDate d = de; !d.isAfter(ate); d = d.plusDays(passo)) {
            int[] v = m.getOrDefault(d, new int[5]);
            pontos.add(new Ponto(d, v[0], v[1], v[2], v[3], v[4]));
        }
        return pontos;
    }

    private List<Etapa> funil() {
        Map<String, Integer> n = new HashMap<>();
        jdbc.query("SELECT tipo, count(*) FROM evento WHERE tipo <> 'LOGIN' GROUP BY tipo",
                rs -> {
                    n.put(rs.getString(1), rs.getInt(2));
                });
        int algum = contar("""
                SELECT count(DISTINCT owner_id) FROM evento
                WHERE tipo IN ('PRIMEIRO_OFX', 'BANCO_CONECTADO', 'BOT_VINCULADO')""");
        return List.of(
                new Etapa("CADASTRO", "Se cadastraram", n.getOrDefault("CADASTRO", 0)),
                new Etapa("EMAIL_CONFIRMADO", "Confirmaram o e-mail", n.getOrDefault("EMAIL_CONFIRMADO", 0)),
                new Etapa("PRIMEIRA_CONTA", "Criaram a 1ª conta", n.getOrDefault("PRIMEIRA_CONTA", 0)),
                new Etapa("PRIMEIRO_LANCAMENTO", "Fizeram o 1º lançamento", n.getOrDefault("PRIMEIRO_LANCAMENTO", 0)),
                new Etapa("ALGUM", "Importaram OFX, conectaram banco ou ligaram o bot", algum),
                new Etapa("PRIMEIRO_OFX", "Importaram um OFX", n.getOrDefault("PRIMEIRO_OFX", 0)),
                new Etapa("BANCO_CONECTADO", "Conectaram um banco", n.getOrDefault("BANCO_CONECTADO", 0)),
                new Etapa("BOT_VINCULADO", "Ligaram o bot", n.getOrDefault("BOT_VINCULADO", 0)));
    }

    /** As últimas 12 semanas de cadastro (segunda a domingo). */
    private List<Coorte> retencao(LocalDate hoje) {
        LocalDate primeira = hoje.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusWeeks(11);
        Map<LocalDate, Coorte> m = new HashMap<>();
        jdbc.query("""
                WITH c AS (
                    SELECT o.id, (o.criado_em AT TIME ZONE ?)::date AS dia FROM owner o
                    WHERE (o.criado_em AT TIME ZONE ?)::date >= ?
                )
                SELECT date_trunc('week', c.dia)::date AS semana, count(*) AS n,
                       count(*) FILTER (WHERE c.dia + 7 <= ?) AS e7,
                       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM acesso_diario a
                                        WHERE a.owner_id = c.id AND a.dia >= c.dia + 7)) AS v7,
                       count(*) FILTER (WHERE c.dia + 30 <= ?) AS e30,
                       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM acesso_diario a
                                        WHERE a.owner_id = c.id AND a.dia >= c.dia + 30)) AS v30
                FROM c GROUP BY 1""",
                rs -> {
                    LocalDate s = rs.getDate("semana").toLocalDate();
                    m.put(s, new Coorte(s, rs.getInt("n"), rs.getInt("e7"), rs.getInt("v7"),
                            rs.getInt("e30"), rs.getInt("v30")));
                },
                zona(), zona(), Date.valueOf(primeira), Date.valueOf(hoje), Date.valueOf(hoje));
        List<Coorte> lista = new ArrayList<>();
        for (LocalDate s = primeira; !s.isAfter(hoje); s = s.plus(1, ChronoUnit.WEEKS)) {
            lista.add(m.getOrDefault(s, new Coorte(s, 0, 0, 0, 0, 0)));
        }
        return lista;
    }

    private int contar(String sql, Object... args) {
        Integer n = jdbc.queryForObject(sql, Integer.class, args);
        return n == null ? 0 : n;
    }
}
