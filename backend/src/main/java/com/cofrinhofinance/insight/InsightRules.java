package com.cofrinhofinance.insight;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryDelta;
import com.cofrinhofinance.analytics.AnalyticsDtos.WeekdayPoint;
import com.cofrinhofinance.card.CardDtos.CardResponse;
import com.cofrinhofinance.card.CardDtos.InvoiceSummary;
import com.cofrinhofinance.common.MoneyFormat;
import com.cofrinhofinance.insight.Insight.Tom;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentResponse;
import com.cofrinhofinance.installment.InstallmentDtos.Status;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionResponse;

/**
 * Regras que transformam números em frases, na voz do cofrinho: direta,
 * bem-humorada e sem julgamento. Funções puras (fáceis de testar).
 *
 * Quando uma regra tem mais de um jeito de dizer a mesma coisa, a variação é
 * escolhida pelo mês: estável durante o mês, diferente no seguinte.
 */
final class InsightRules {

    private static final Locale PT_BR = Locale.of("pt", "BR");
    private static final BigDecimal HUNDRED = new BigDecimal("100");
    /** Diferenças abaixo disso (na moeda do escopo) não rendem insight. */
    private static final BigDecimal MINIMO = new BigDecimal("20");
    private static final String[] DIAS = {"segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"};

    private InsightRules() {
    }

    static List<Insight> gerar(InsightInput in) {
        List<Insight> out = new ArrayList<>();
        boolean semMovimento = in.resumo().totalEntradas().signum() == 0 && in.resumo().totalSaidas().signum() == 0;
        if (semMovimento) {
            semMovimento(in, out);
        } else {
            categoriaEmAlta(in, out);
            categoriaNova(in, out);
            categoriaEmQueda(in, out);
            ritmo(in, out);
            saldoDoMes(in, out);
            maiorGasto(in, out);
            diaDaSemana(in, out);
        }
        if (in.mesCorrente()) {
            faturas(in, out);
            limites(in, out);
            assinaturas(in, out);
            parcelasTerminando(in, out);
        }
        out.sort(Comparator.comparingInt(Insight::prioridade).reversed());
        return out;
    }

    /** O insight de maior prioridade, ou uma mensagem neutra quando não há nada a dizer. */
    static Insight destaque(List<Insight> insights, InsightInput in) {
        if (!insights.isEmpty()) {
            return insights.getFirst();
        }
        return new Insight("TUDO_TRANQUILO", Tom.NEUTRO, "🐷", "Tudo tranquilo por aqui",
                variar(in, "TUDO_TRANQUILO",
                        "Nada fora do comum em " + mes(in.mes()) + ".",
                        "Mês sem sustos até agora."), 0);
    }

    // ------------------------------------------------------------------ regras
    //
    // Uma ideia por aviso: o título diz a coisa com o número principal; a mensagem é
    // uma linha curta de contexto (no máximo um número de apoio). Sem travessão.

    private static void semMovimento(InsightInput in, List<Insight> out) {
        if (in.mesCorrente() && in.hoje().getDayOfMonth() < 3) {
            return;   // o mês mal começou
        }
        out.add(new Insight("SEM_MOVIMENTO", Tom.DICA, "🐷", "Nenhum lançamento em " + mes(in.mes()),
                "Registre o primeiro pelo bot: /gasto 25,90 mercado", 50));
    }

    private static void categoriaEmAlta(InsightInput in, List<Insight> out) {
        List<CategoryDelta> cats = in.categorias().categorias();
        BigDecimal piso = MINIMO.max(pct(in.resumo().totalSaidas(), 5));
        cats.stream()
                .filter(c -> c.anterior().signum() > 0 && c.variacaoPercentual() != null
                        && c.variacaoPercentual().compareTo(new BigDecimal("20")) >= 0
                        && c.diferenca().compareTo(piso) >= 0)
                .max(Comparator.comparing(CategoryDelta::diferenca))
                .ifPresent(c -> {
                    boolean maior = !cats.isEmpty() && cats.getFirst().categoryId().equals(c.categoryId());
                    out.add(new Insight("CATEGORIA_EM_ALTA", Tom.ALERTA, "👀",
                            rotulo(c.icone(), c.nome()) + " subiu " + inteiro(c.variacaoPercentual()) + "%",
                            maior ? "Virou sua maior categoria do mês."
                                    : "Em relação a " + mes(in.mes().minusMonths(1)) + ".",
                            maior ? 80 : 70));
                });
    }

    private static void categoriaNova(InsightInput in, List<Insight> out) {
        BigDecimal piso = MINIMO.max(pct(in.resumo().totalSaidas(), 15));
        in.categorias().categorias().stream()
                .filter(c -> c.anterior().signum() == 0 && c.atual().compareTo(piso) >= 0)
                .max(Comparator.comparing(CategoryDelta::atual))
                .ifPresent(c -> out.add(new Insight("CATEGORIA_NOVA", Tom.NEUTRO, "🆕",
                        "Gasto novo: " + rotulo(c.icone(), c.nome()),
                        dinheiro(in, c.atual()) + " este mês. Não apareceu em " + mes(in.mes().minusMonths(1)) + ".",
                        45)));
    }

    /** Só no fim do mês: no começo, tudo "cai" em relação ao mês anterior inteiro. */
    private static void categoriaEmQueda(InsightInput in, List<Insight> out) {
        if (!in.mesQuaseCompleto()) {
            return;
        }
        in.categorias().categorias().stream()
                .filter(c -> c.variacaoPercentual() != null
                        && c.variacaoPercentual().compareTo(new BigDecimal("-20")) <= 0
                        && c.diferenca().negate().compareTo(MINIMO) >= 0)
                .min(Comparator.comparing(CategoryDelta::diferenca))
                .ifPresent(c -> out.add(new Insight("CATEGORIA_EM_QUEDA", Tom.POSITIVO, "🎉",
                        rotulo(c.icone(), c.nome()) + " caiu " + inteiro(c.variacaoPercentual().negate()) + "%",
                        "Em relação a " + mes(in.mes().minusMonths(1)) + ". Mandou bem!", 55)));
    }

    private static void ritmo(InsightInput in, List<Insight> out) {
        var r = in.ritmo();
        if (r.variacaoPercentual() == null || r.diaReferencia() < 3) {
            return;
        }
        BigDecimal v = r.variacaoPercentual();
        BigDecimal dif = r.diferenca().abs();
        if (dif.compareTo(MINIMO) < 0) {
            return;
        }
        String anterior = mes(in.mes().minusMonths(1));
        if (v.compareTo(new BigDecimal("-10")) <= 0) {
            out.add(new Insight("RITMO_ABAIXO", Tom.POSITIVO, "🐜",
                    dinheiro(in, dif) + " a menos que em " + anterior,
                    "Comparando até o dia " + r.diaReferencia() + ". Assim o cofrinho engorda!", 60));
        } else if (v.compareTo(new BigDecimal("15")) >= 0) {
            out.add(new Insight("RITMO_ACIMA", Tom.ALERTA, "🏃",
                    dinheiro(in, dif) + " a mais que em " + anterior,
                    "Comparando até o dia " + r.diaReferencia() + ".", 75));
        }
    }

    private static void saldoDoMes(InsightInput in, List<Insight> out) {
        var s = in.resumo();
        if (s.totalEntradas().signum() == 0 && !in.mesQuaseCompleto()) {
            return;   // ainda não entrou salário: comparar agora só assusta
        }
        if (s.resultado().signum() > 0 && s.totalEntradas().signum() > 0) {
            out.add(new Insight("SOBROU", Tom.POSITIVO, "🐷",
                    "Sobraram " + dinheiro(in, s.resultado()) + " em " + mes(in.mes()),
                    inteiro(pct100(s.resultado(), s.totalEntradas())) + "% do que entrou", 40));
        } else if (s.resultado().signum() < 0) {
            out.add(new Insight("NO_VERMELHO", Tom.ALERTA, "🚨",
                    "Saíram " + dinheiro(in, s.resultado().negate()) + " a mais do que entrou",
                    "Em " + mes(in.mes()) + ".", 85));
        }
    }

    private static void maiorGasto(InsightInput in, List<Insight> out) {
        var c = in.calor();
        if (c.maiorGasto() == null || c.total().signum() == 0) {
            return;
        }
        long diasComGasto = c.dias().stream().filter(d -> d.total().signum() > 0).count();
        BigDecimal parte = pct100(c.maiorGasto().total(), c.total());
        if (diasComGasto >= 3 && parte.compareTo(new BigDecimal("30")) >= 0) {
            out.add(new Insight("DIA_MAIS_PESADO", Tom.NEUTRO, "📅",
                    inteiro(parte) + "% dos gastos num dia só",
                    "Foi o dia " + dataCurta(c.maiorGasto().data()) + ", o mais pesado do mês.", 30));
        }
    }

    private static void diaDaSemana(InsightInput in, List<Insight> out) {
        var c = in.calor();
        long decorridos = ChronoUnit.DAYS.between(c.from(), c.to().isBefore(in.hoje()) ? c.to() : in.hoje()) + 1;
        if (decorridos < 14 || c.total().signum() == 0) {
            return;
        }
        c.diasDaSemana().stream()
                .max(Comparator.comparing(WeekdayPoint::total))
                .filter(w -> w.percentual().compareTo(new BigDecimal("35")) >= 0)
                .ifPresent(w -> out.add(new Insight("DIA_DA_SEMANA", Tom.NEUTRO, "🗓️",
                        capitalizar(DIAS[w.diaSemana() - 1]) + " é o seu dia de gastar",
                        inteiro(w.percentual()) + "% das saídas de " + mes(in.mes()) + " caíram numa "
                                + DIAS[w.diaSemana() - 1] + (w.diaSemana() >= 6 ? "" : "-feira") + ".", 25)));
    }

    private static void faturas(InsightInput in, List<Insight> out) {
        for (CardResponse card : in.cartoes()) {
            InvoiceSummary f = card.faturaFechada();
            if (f != null && f.total().signum() > 0 && f.diasAteVencer() >= 0 && f.diasAteVencer() <= 5) {
                out.add(new Insight("FATURA_VENCENDO", Tom.ALERTA, "💳", "Fatura do " + card.nome() + " vence "
                        + quando(f.diasAteVencer()),
                        dinheiro(in, f.total()) + " para pagar até " + dataCurta(f.vencimento()) + ".", 95));
            }
        }
    }

    private static void limites(InsightInput in, List<Insight> out) {
        for (CardResponse card : in.cartoes()) {
            if (card.percentualUsado().compareTo(new BigDecimal("80")) >= 0) {
                out.add(new Insight("LIMITE_ALTO", Tom.ALERTA, "⚠️",
                        "Limite do " + card.nome() + ": " + inteiro(card.percentualUsado()) + "% usado",
                        "Sobram " + dinheiro(in, card.disponivel().max(BigDecimal.ZERO)) + ".", 88));
            }
        }
    }

    private static void assinaturas(InsightInput in, List<Insight> out) {
        List<SubscriptionResponse> ativas = in.assinaturas().stream().filter(SubscriptionResponse::ativo).toList();
        if (ativas.isEmpty()) {
            return;
        }
        SubscriptionResponse proxima = ativas.stream()
                .min(Comparator.comparing(SubscriptionResponse::proximaCobranca)).orElseThrow();
        if (proxima.diasAteProxima() <= 1) {
            out.add(new Insight("ASSINATURA_HOJE", Tom.DICA, "📺", proxima.descricao() + " cobra "
                    + quando(proxima.diasAteProxima()),
                    dinheiro(in, proxima.valor()) + " na conta " + proxima.accountNome() + ".", 65));
        }
        BigDecimal mensal = ativas.stream().map(SubscriptionResponse::valorMensal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        out.add(new Insight("ASSINATURAS", Tom.NEUTRO, "📺",
                ativas.size() == 1 ? "1 assinatura ativa" : ativas.size() + " assinaturas ativas",
                dinheiro(in, mensal) + " por mês", 35));
    }

    private static void parcelasTerminando(InsightInput in, List<Insight> out) {
        List<InstallmentResponse> acabando = in.parcelamentos().stream()
                .filter(p -> p.status() == Status.ATIVO && YearMonth.from(p.ultimaParcela()).equals(in.mes()))
                .toList();
        if (acabando.isEmpty()) {
            return;
        }
        BigDecimal alivio = acabando.stream().map(InstallmentResponse::valorParcela)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        String titulo = acabando.size() == 1 ? acabando.getFirst().descricao() + " termina este mês"
                : acabando.size() + " parcelamentos terminam este mês";
        out.add(new Insight("PARCELAS_TERMINANDO", Tom.POSITIVO, "🎈", titulo,
                dinheiro(in, alivio) + " a menos por mês a partir de " + mes(in.mes().plusMonths(1)) + ".", 45));
    }

    // ------------------------------------------------------------------ texto

    private static String variar(InsightInput in, String codigo, String... opcoes) {
        int i = Math.floorMod((in.mes().toString() + codigo).hashCode(), opcoes.length);
        return opcoes[i];
    }

    private static String dinheiro(InsightInput in, BigDecimal v) {
        return MoneyFormat.format(v, in.moeda());
    }

    private static String rotulo(String icone, String nome) {
        return icone == null ? nome : icone + " " + nome;
    }

    static String mes(YearMonth m) {
        return m.getMonth().getDisplayName(TextStyle.FULL, PT_BR);
    }

    private static String dataCurta(LocalDate d) {
        return "%02d/%02d".formatted(d.getDayOfMonth(), d.getMonthValue());
    }

    private static String quando(long dias) {
        if (dias <= 0) {
            return "hoje";
        }
        return dias == 1 ? "amanhã" : "em " + dias + " dias";
    }

    private static String inteiro(BigDecimal v) {
        return v.setScale(0, RoundingMode.HALF_UP).toPlainString();
    }

    private static BigDecimal pct(BigDecimal v, int percent) {
        return v.multiply(BigDecimal.valueOf(percent)).divide(HUNDRED, 2, RoundingMode.HALF_UP);
    }

    private static BigDecimal pct100(BigDecimal part, BigDecimal whole) {
        return whole.signum() == 0 ? BigDecimal.ZERO : part.multiply(HUNDRED).divide(whole, 2, RoundingMode.HALF_UP);
    }

    private static String capitalizar(String s) {
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }
}
