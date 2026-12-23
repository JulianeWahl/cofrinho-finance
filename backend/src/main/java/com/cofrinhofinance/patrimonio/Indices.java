package com.cofrinhofinance.patrimonio;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.YearMonth;
import java.util.List;
import java.util.NavigableMap;
import java.util.Optional;
import java.util.TreeMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.config.AppProperties;
import com.cofrinhofinance.patrimonio.BcbApi.Serie;

/**
 * CDI, IPCA, euro e dólar (PTAX) do Banco Central, guardados no banco de dados. Cada série é buscada
 * no máximo uma vez por dia; se o Banco Central não responde, fica valendo o que já
 * estava guardado e só se tenta de novo uma hora depois.
 */
@Component
public class Indices {

    private static final Logger log = LoggerFactory.getLogger(Indices.class);
    /** Na primeira vez, quanto do passado buscar. */
    static final int ANOS_MENSAIS = 20;
    static final int ANOS_CAMBIO = 2;
    /** Nas vezes seguintes, rebusca um pouco antes do último ponto (o BCB às vezes revisa). */
    static final int DIAS_REVISAO = 40;
    static final Duration ESPERA_DEPOIS_DE_FALHA = Duration.ofHours(1);

    private final BcbApi bcb;
    private final JdbcClient jdbc;
    private final org.springframework.jdbc.core.JdbcTemplate batch;
    private final Clock clock;
    private final ZoneId zona;
    /** O cache é gravado na transação dele, mesmo quando quem pede só está lendo. */
    private final TransactionTemplate propria;

    Indices(BcbApi bcb, JdbcClient jdbc, org.springframework.jdbc.core.JdbcTemplate batch, Clock clock,
            AppProperties props, PlatformTransactionManager tx) {
        this.bcb = bcb;
        this.batch = batch;
        this.propria = new TransactionTemplate(tx);
        this.propria.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.jdbc = jdbc;
        this.clock = clock;
        this.zona = props.timezone();
    }

    /** Cotação de uma moeda: quantos reais vale uma unidade dela, na data. */
    public record Cotacao(Moeda moeda, BigDecimal valor, LocalDate data) {
    }

    /** A cotação mais recente até a data (inclusive), ou vazio se nunca deu para buscar. Real: sempre 1. */
    public Optional<Cotacao> cotacao(Moeda moeda, LocalDate ate) {
        Optional<Serie> serie = Serie.cambio(moeda);
        if (serie.isEmpty()) {
            return Optional.of(new Cotacao(moeda, BigDecimal.ONE, ate));
        }
        atualizar(serie.get());
        return jdbc.sql("select data, valor from indice where serie = ? and data <= ? order by data desc limit 1")
                .param(serie.get().name()).param(ate)
                .query((rs, n) -> new Cotacao(moeda, rs.getBigDecimal(2), rs.getDate(1).toLocalDate()))
                .optional();
    }

    /** Todas as cotações da moeda desde a data (para converter meses passados). Real: vazio. */
    public NavigableMap<LocalDate, BigDecimal> desde(Moeda moeda, LocalDate de) {
        NavigableMap<LocalDate, BigDecimal> m = new TreeMap<>();
        Optional<Serie> serie = Serie.cambio(moeda);
        if (serie.isEmpty()) {
            return m;
        }
        atualizar(serie.get());
        // pega também a última antes de "de", para o primeiro dia ter cotação
        jdbc.sql("""
                select data, valor from indice where serie = ?
                  and data >= coalesce((select max(data) from indice where serie = ? and data < ?), ?)
                order by data
                """).param(serie.get().name()).param(serie.get().name()).param(de).param(de)
                .query((rs, n) -> m.put(rs.getDate(1).toLocalDate(), rs.getBigDecimal(2))).list();
        return m;
    }

    /** Série mensal (CDI ou IPCA) em % no mês, por mês. */
    public NavigableMap<YearMonth, BigDecimal> mensal(Serie serie, YearMonth de) {
        if (!serie.mensal()) {
            throw new IllegalArgumentException(serie + " não é mensal");
        }
        atualizar(serie);
        NavigableMap<YearMonth, BigDecimal> m = new TreeMap<>();
        jdbc.sql("select data, valor from indice where serie = ? and data >= ? order by data")
                .param(serie.name()).param(de.atDay(1))
                .query((rs, n) -> m.put(YearMonth.from(rs.getDate(1).toLocalDate()), rs.getBigDecimal(2))).list();
        return m;
    }

    /** Busca no Banco Central se ainda não buscou hoje (e se não falhou há menos de uma hora). */
    void atualizar(Serie serie) {
        propria.executeWithoutResult(st -> buscarSePreciso(serie));
    }

    private void buscarSePreciso(Serie serie) {
        Instant agora = Instant.now(clock);
        LocalDate hoje = LocalDate.ofInstant(agora, zona);
        Optional<Instant[]> busca = jdbc.sql("select tentativa_em, sucesso_em from indice_busca where serie = ?")
                .param(serie.name())
                .query((rs, n) -> new Instant[] {
                        rs.getTimestamp(1).toInstant(),
                        rs.getTimestamp(2) == null ? null : rs.getTimestamp(2).toInstant() })
                .optional();
        if (busca.isPresent()) {
            Instant sucesso = busca.get()[1];
            Instant tentativa = busca.get()[0];
            if (sucesso != null && LocalDate.ofInstant(sucesso, zona).equals(hoje)) {
                return;
            }
            if (tentativa.isAfter(agora.minus(ESPERA_DEPOIS_DE_FALHA))) {
                return;
            }
        }
        LocalDate ultimo = jdbc.sql("select max(data) from indice where serie = ?").param(serie.name())
                .query(LocalDate.class).optional().orElse(null);
        LocalDate de = ultimo != null ? ultimo.minusDays(DIAS_REVISAO)
                : hoje.minusYears(serie.mensal() ? ANOS_MENSAIS : ANOS_CAMBIO).withDayOfMonth(1);
        jdbc.sql("""
                insert into indice_busca (serie, tentativa_em) values (?, ?)
                on conflict (serie) do update set tentativa_em = excluded.tentativa_em
                """).param(serie.name()).param(java.sql.Timestamp.from(agora)).update();
        try {
            List<BcbApi.Ponto> pontos = bcb.serie(serie, de, hoje);
            batch.batchUpdate("""
                    insert into indice (serie, data, valor) values (?, ?, ?)
                    on conflict (serie, data) do update set valor = excluded.valor
                    """, pontos.stream().map(p -> new Object[] { serie.name(), p.data(), p.valor() }).toList());
            jdbc.sql("update indice_busca set sucesso_em = ? where serie = ?")
                    .param(java.sql.Timestamp.from(agora)).param(serie.name()).update();
        } catch (RuntimeException e) {
            log.warn("Banco Central indisponível para a série {} ({}); usando o que já está guardado.", serie,
                    e.getClass().getSimpleName());
        }
    }
}
