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
 * escolhida pelo mês — estável durante o mês, diferente no seguinte.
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
                        "Nada fora do comum em " + mes(in.mes()) + ". Seguimos de olho!",
                        "Mês sem sustos até agora. O cofrinho aprova."), 0);
    }

    // ------------------------------------------------------------------ regras

    private static void semMovimento(InsightInput in, List<Insight> out) {
        if (in.mesCorrente() && in.hoje().getDayOfMonth() < 3) {
            return;   // o mês mal começou
        }
        out.add(new Insight("SEM_MOVIMENTO", Tom.DICA, "🐷", "Cofrinho com fome",
                "Nenhum lançamento em " + mes(in.mes()) + " ainda. Que tal registrar o primeiro pelo bot? "
                        + "Ex.: /gasto 25,90 mercado", 50));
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
                    String nome = rotulo(c.icone(), c.nome());
                    String msg = maior
                            ? variar(in, "CATEGORIA_EM_ALTA",
                                    nome + " subiu " + inteiro(c.variacaoPercentual()) + "% e virou sua maior "
                                            + "categoria. Vale um olhar antes de virar hábito!",
                                    nome + " cresceu " + inteiro(c.variacaoPercentual()) + "% e assumiu a liderança "
                                            + "dos gastos. Foi planejado ou foi escapando?")
                            : nome + " subiu " + inteiro(c.variacaoPercentual()) + "% em relação a "
                                    + mes(in.mes().minusMonths(1)) + ": " + dinheiro(in, c.atual()) + " contra "
                                    + dinheiro(in, c.anterior()) + ".";
                    out.add(new Insight("CATEGORIA_EM_ALTA", Tom.ALERTA, "👀",
                            "Seu dinheiro pode trabalhar melhor por você", msg, maior ? 80 : 70));
                });
    }

    private static void categoriaNova(InsightInput in, List<Insight> out) {
        BigDecimal piso = MINIMO.max(pct(in.resumo().totalSaidas(), 15));
        in.categorias().categorias().stream()
                .filter(c -> c.anterior().signum() == 0 && c.atual().compareTo(piso) >= 0)
                .max(Comparator.comparing(CategoryDelta::atual))
                .ifPresent(c -> out.add(new Insight("CATEGORIA_NOVA", Tom.NEUTRO, "🆕", "Gasto novo no pedaço",
                        rotulo(c.icone(), c.nome()) + " apareceu este mês com " + dinheiro(in, c.atual())
                                + " e não estava lá em " + mes(in.mes().minusMonths(1)) + ".", 45)));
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
                .ifPresent(c -> out.add(new Insight("CATEGORIA_EM_QUEDA", Tom.POSITIVO, "🎉", "Mandou bem",
                        variar(in, "CATEGORIA_EM_QUEDA",
                                rotulo(c.icone(), c.nome()) + " caiu " + inteiro(c.variacaoPercentual().negate())
                                        + "%: " + dinheiro(in, c.atual()) + " contra " + dinheiro(in, c.anterior())
                                        + " em " + mes(in.mes().minusMonths(1)) + ".",
                                "Você gastou " + inteiro(c.variacaoPercentual().negate()) + "% menos com "
                                        + rotulo(c.icone(), c.nome()) + " do que em " + mes(in.mes().minusMonths(1))
                                        + ". Isso é dinheiro que fica no cofrinho!"), 55)));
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
        if (v.compareTo(new BigDecimal("-10")) <= 0) {
            out.add(new Insight("RITMO_ABAIXO", Tom.POSITIVO, "🐜", "Ritmo de formiguinha",
                    variar(in, "RITMO_ABAIXO",
                            "Você gastou " + dinheiro(in, dif) + " a menos que até o dia " + r.diaReferencia()
                                    + " de " + mes(in.mes().minusMonths(1)) + " (" + inteiro(v) + "%).",
                            "Até o dia " + r.diaReferencia() + ", " + inteiro(v.negate()) + "% menos gastos que no "
                                    + "mês passado. Assim o cofrinho engorda!"), 60));
        } else if (v.compareTo(new BigDecimal("15")) >= 0) {
            out.add(new Insight("RITMO_ACIMA", Tom.ALERTA, "🏃", "Ritmo acelerado",
                    "Até o dia " + r.diaReferencia() + " você já gastou " + dinheiro(in, dif)
                            + " a mais que no mesmo ponto de " + mes(in.mes().minusMonths(1))
                            + " (+" + inteiro(v) + "%).", 75));
        }
    }

    private static void saldoDoMes(InsightInput in, List<Insight> out) {
        var s = in.resumo();
        if (s.totalEntradas().signum() == 0 && !in.mesQuaseCompleto()) {
            return;   // ainda não entrou salário: comparar agora só assusta
        }
        if (s.resultado().signum() > 0 && s.totalEntradas().signum() > 0) {
            out.add(new Insight("SOBROU", Tom.POSITIVO, "🐷", "O cofrinho agradece",
                    variar(in, "SOBROU",
                            "Até agora sobraram " + dinheiro(in, s.resultado()) + " em " + mes(in.mes()) + " — "
                                    + inteiro(pct100(s.resultado(), s.totalEntradas())) + "% do que entrou.",
                            "Entrou mais do que saiu: " + dinheiro(in, s.resultado()) + " de folga em "
                                    + mes(in.mes()) + ". Que tal guardar uma parte?"), 40));
        } else if (s.resultado().signum() < 0) {
            out.add(new Insight("NO_VERMELHO", Tom.ALERTA, "🚨", "Saídas passaram as entradas",
                    "Em " + mes(in.mes()) + ", as saídas superaram as entradas em "
                            + dinheiro(in, s.resultado().negate()) + ".", 85));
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
            out.add(new Insight("DIA_MAIS_PESADO", Tom.NEUTRO, "📅", "Dia mais pesado",
                    "Só o dia " + dataCurta(c.maiorGasto().data()) + " concentrou "
                            + dinheiro(in, c.maiorGasto().total()) + " — " + inteiro(parte) + "% dos gastos do mês.",
                    30));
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
                        dinheiro(in, f.total()) + " para pagar até " + dataCurta(f.vencimento())
                                + ". Pagou? Registre como transferência para o cartão.", 95));
            }
        }
    }

    private static void limites(InsightInput in, List<Insight> out) {
        for (CardResponse card : in.cartoes()) {
            if (card.percentualUsado().compareTo(new BigDecimal("80")) >= 0) {
                out.add(new Insight("LIMITE_ALTO", Tom.ALERTA, "⚠️", "Limite do " + card.nome() + " quase no fim",
                        "Você já usou " + inteiro(card.percentualUsado()) + "% do limite: sobram "
                                + dinheiro(in, card.disponivel().max(BigDecimal.ZERO)) + ".", 88));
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
                    dinheiro(in, proxima.valor()) + " na conta " + proxima.accountNome()
                            + ". Ainda está usando? Se não, é uma boa hora para cancelar.", 65));
        }
        BigDecimal mensal = ativas.stream().map(SubscriptionResponse::valorMensal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        String sufixo = proxima.diasAteProxima() <= 7
                ? " A próxima é " + proxima.descricao() + ", " + quando(proxima.diasAteProxima()) + "." : "";
        out.add(new Insight("ASSINATURAS", Tom.NEUTRO, "📺",
                ativas.size() == 1 ? "1 assinatura ativa" : ativas.size() + " assinaturas ativas",
                (ativas.size() == 1 ? "Ela soma " : "Elas somam ") + dinheiro(in, mensal) + " por mês ("
                        + dinheiro(in, mensal.multiply(BigDecimal.valueOf(12))) + " por ano)." + sufixo, 35));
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
        String titulo = acabando.size() == 1 ? "Um parcelamento termina este mês"
                : acabando.size() + " parcelamentos terminam este mês";
        out.add(new Insight("PARCELAS_TERMINANDO", Tom.POSITIVO, "🎈", titulo,
                "A partir de " + mes(in.mes().plusMonths(1)) + ", são " + dinheiro(in, alivio)
                        + " a menos por mês" + (acabando.size() == 1 ? " (" + acabando.getFirst().descricao() + ")" : "")
                        + ".", 45));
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
