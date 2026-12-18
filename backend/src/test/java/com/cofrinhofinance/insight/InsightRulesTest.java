package com.cofrinhofinance.insight;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryComparisonResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryDelta;
import com.cofrinhofinance.analytics.AnalyticsDtos.DayAmount;
import com.cofrinhofinance.analytics.AnalyticsDtos.HeatmapResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.SpendingPaceResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.SummaryResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.WeekdayPoint;
import com.cofrinhofinance.analytics.Nivel;
import com.cofrinhofinance.card.CardDtos.CardResponse;
import com.cofrinhofinance.card.CardDtos.InvoiceSummary;
import com.cofrinhofinance.card.CicloFatura;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentResponse;
import com.cofrinhofinance.installment.InstallmentDtos.Status;
import com.cofrinhofinance.insight.Insight.Tom;
import com.cofrinhofinance.recurring.Periodicidade;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionResponse;

class InsightRulesTest {

    private static final YearMonth MES = YearMonth.of(2026, 3);
    private static final LocalDate HOJE = LocalDate.of(2026, 3, 20);

    private static BigDecimal bd(String v) {
        return new BigDecimal(v);
    }

    /** Construtor fluente de entradas: tudo zerado até ser preenchido. */
    private static final class In {
        YearMonth mes = MES;
        LocalDate hoje = HOJE;
        BigDecimal entradas = BigDecimal.ZERO;
        BigDecimal saidas = BigDecimal.ZERO;
        BigDecimal ritmoVar = null;
        BigDecimal ritmoDif = BigDecimal.ZERO;
        List<CategoryDelta> cats = new ArrayList<>();
        List<WeekdayPoint> semana = new ArrayList<>();
        List<DayAmount> dias = new ArrayList<>();
        DayAmount maior = null;
        List<SubscriptionResponse> subs = new ArrayList<>();
        List<CardResponse> cards = new ArrayList<>();
        List<InstallmentResponse> parc = new ArrayList<>();

        InsightInput build() {
            LocalDate from = mes.atDay(1);
            LocalDate to = mes.atEndOfMonth();
            return new InsightInput(mes, hoje, Moeda.BRL,
                    new SummaryResponse(Moeda.BRL, from, to, BigDecimal.ZERO, entradas, saidas,
                            entradas.subtract(saidas), entradas.subtract(saidas)),
                    new SpendingPaceResponse(Moeda.BRL, mes, hoje.getDayOfMonth(), saidas, saidas, saidas,
                            ritmoDif, ritmoVar, List.of()),
                    new HeatmapResponse(Moeda.BRL, from, to, saidas, BigDecimal.ZERO, maior, semana, dias),
                    new CategoryComparisonResponse(Moeda.BRL, mes, Tipo.DESPESA, Nivel.CATEGORIA, saidas,
                            BigDecimal.ZERO, cats),
                    subs, cards, parc);
        }
    }

    private static List<String> codigos(InsightInput in) {
        return InsightRules.gerar(in).stream().map(Insight::codigo).toList();
    }

    @Test
    void semMovimentoSugereOBot() {
        In in = new In();
        List<Insight> out = InsightRules.gerar(in.build());
        assertThat(out).extracting(Insight::codigo).containsExactly("SEM_MOVIMENTO");
        assertThat(out.getFirst().titulo()).isEqualTo("Nenhum lançamento em março");
        assertThat(out.getFirst().mensagem()).contains("/gasto");
    }

    @Test
    void semMovimentoNoComecoDoMesFicaQuieto() {
        In in = new In();
        in.hoje = LocalDate.of(2026, 3, 2);
        InsightInput input = in.build();
        List<Insight> out = InsightRules.gerar(input);
        assertThat(out).isEmpty();
        assertThat(InsightRules.destaque(out, input).codigo()).isEqualTo("TUDO_TRANQUILO");
    }

    @Test
    void categoriaEmAltaQueViraALider() {
        In in = new In();
        in.entradas = bd("5000");
        in.saidas = bd("1000");
        in.cats.add(new CategoryDelta(1L, "Restaurante", "prato", bd("600"), bd("300"), bd("300"), bd("100")));
        in.cats.add(new CategoryDelta(2L, "Mercado", "carrinho", bd("400"), bd("390"), bd("10"), bd("2.56")));
        List<Insight> out = InsightRules.gerar(in.build());
        Insight alta = out.stream().filter(i -> i.codigo().equals("CATEGORIA_EM_ALTA")).findFirst().orElseThrow();
        assertThat(alta.tom()).isEqualTo(Tom.ALERTA);
        assertThat(alta.prioridade()).isEqualTo(80);
        assertThat(alta.titulo()).isEqualTo("Restaurante subiu 100%");
        assertThat(alta.mensagem()).isEqualTo("Virou sua maior categoria do mês.");
    }

    @Test
    void altaPequenaEmDinheiroNaoViraInsight() {
        In in = new In();
        in.entradas = bd("5000");
        in.saidas = bd("1000");
        // +100%, mas só R$ 10 a mais
        in.cats.add(new CategoryDelta(1L, "Café", null, bd("20"), bd("10"), bd("10"), bd("100")));
        assertThat(codigos(in.build())).doesNotContain("CATEGORIA_EM_ALTA");
    }

    @Test
    void categoriaNovaEQuedaNoFimDoMes() {
        In in = new In();
        in.hoje = LocalDate.of(2026, 3, 28);
        in.entradas = bd("5000");
        in.saidas = bd("1000");
        in.cats.add(new CategoryDelta(1L, "Viagem", "✈️", bd("500"), BigDecimal.ZERO, bd("500"), null));
        in.cats.add(new CategoryDelta(2L, "Mercado", "🛒", bd("300"), bd("600"), bd("-300"), bd("-50")));
        List<String> c = codigos(in.build());
        assertThat(c).contains("CATEGORIA_NOVA", "CATEGORIA_EM_QUEDA");
    }

    @Test
    void quedaNoComecoDoMesNaoContaVantagem() {
        In in = new In();
        in.hoje = LocalDate.of(2026, 3, 10);
        in.entradas = bd("5000");
        in.saidas = bd("300");
        in.cats.add(new CategoryDelta(2L, "Mercado", "🛒", bd("300"), bd("600"), bd("-300"), bd("-50")));
        assertThat(codigos(in.build())).doesNotContain("CATEGORIA_EM_QUEDA");
    }

    @Test
    void ritmoAbaixoEAcima() {
        In abaixo = new In();
        abaixo.entradas = bd("5000");
        abaixo.saidas = bd("800");
        abaixo.ritmoVar = bd("-20");
        abaixo.ritmoDif = bd("-200");
        assertThat(codigos(abaixo.build())).contains("RITMO_ABAIXO").doesNotContain("RITMO_ACIMA");

        In acima = new In();
        acima.entradas = bd("5000");
        acima.saidas = bd("1200");
        acima.ritmoVar = bd("30");
        acima.ritmoDif = bd("280");
        assertThat(codigos(acima.build())).contains("RITMO_ACIMA");
    }

    @Test
    void saldoNegativoEhAlertaForte() {
        In in = new In();
        in.entradas = bd("1000");
        in.saidas = bd("1500");
        List<Insight> out = InsightRules.gerar(in.build());
        Insight v = out.stream().filter(i -> i.codigo().equals("NO_VERMELHO")).findFirst().orElseThrow();
        assertThat(v.titulo()).isEqualTo("Saíram R$ 500,00 a mais do que entrou");
    }

    @Test
    void semSalarioAindaNaoCompara() {
        In in = new In();
        in.hoje = LocalDate.of(2026, 3, 10);
        in.saidas = bd("500");
        assertThat(codigos(in.build())).doesNotContain("NO_VERMELHO", "SOBROU");
    }

    @Test
    void sobrouNoMes() {
        In in = new In();
        in.entradas = bd("4000");
        in.saidas = bd("3000");
        Insight s = InsightRules.gerar(in.build()).stream()
                .filter(i -> i.codigo().equals("SOBROU")).findFirst().orElseThrow();
        assertThat(s.tom()).isEqualTo(Tom.POSITIVO);
        assertThat(s.titulo()).isEqualTo("Sobraram R$ 1.000,00 em março");
        assertThat(s.mensagem()).isEqualTo("25% do que entrou");
    }

    @Test
    void diaMaisPesadoEDiaDaSemana() {
        In in = new In();
        in.entradas = bd("5000");
        in.saidas = bd("1000");
        in.dias.add(new DayAmount(LocalDate.of(2026, 3, 6), bd("500"), 1));
        in.dias.add(new DayAmount(LocalDate.of(2026, 3, 13), bd("300"), 1));
        in.dias.add(new DayAmount(LocalDate.of(2026, 3, 14), bd("200"), 1));
        in.maior = in.dias.getFirst();
        in.semana.add(new WeekdayPoint(5, "sexta", bd("800"), 2, bd("80")));
        in.semana.add(new WeekdayPoint(6, "sábado", bd("200"), 1, bd("20")));
        List<Insight> out = InsightRules.gerar(in.build());
        assertThat(out).extracting(Insight::codigo).contains("DIA_MAIS_PESADO", "DIA_DA_SEMANA");
        Insight semana = out.stream().filter(i -> i.codigo().equals("DIA_DA_SEMANA")).findFirst().orElseThrow();
        assertThat(semana.titulo()).isEqualTo("Sexta é o seu dia de gastar");
        assertThat(semana.mensagem()).contains("sexta-feira");
    }

    private static InvoiceSummary fatura(long dias) {
        return new InvoiceSummary(MES, MES.atDay(1), MES.atDay(10), MES.atDay(11), HOJE.plusDays(dias),
                bd("1234.56"), 4, CicloFatura.Status.FECHADA, dias);
    }

    private static CardResponse cartao(String usado, InvoiceSummary fechada) {
        BigDecimal u = bd(usado);
        return new CardResponse(9L, "Nubank", "Nubank", Moeda.BRL, bd("1000"), u, bd("1000").subtract(u),
                u.multiply(bd("100")).divide(bd("1000")), 11, 23, u.negate(), null, fechada);
    }

    @Test
    void faturaVencendoELimiteAlto() {
        In in = new In();
        in.entradas = bd("5000");
        in.saidas = bd("100");
        in.cards.add(cartao("850", fatura(2)));
        List<Insight> out = InsightRules.gerar(in.build());
        assertThat(out.getFirst().codigo()).isEqualTo("FATURA_VENCENDO");   // maior prioridade
        assertThat(out.getFirst().titulo()).contains("Nubank").contains("em 2 dias");
        assertThat(out).extracting(Insight::codigo).contains("LIMITE_ALTO");
    }

    @Test
    void faturaLongeOuDeOutroMesNaoAparece() {
        In longe = new In();
        longe.entradas = bd("5000");
        longe.saidas = bd("100");
        longe.cards.add(cartao("100", fatura(10)));
        assertThat(codigos(longe.build())).doesNotContain("FATURA_VENCENDO", "LIMITE_ALTO");

        In passado = new In();
        passado.mes = MES.minusMonths(1);
        passado.entradas = bd("5000");
        passado.saidas = bd("100");
        passado.cards.add(cartao("900", fatura(1)));
        assertThat(codigos(passado.build())).doesNotContain("FATURA_VENCENDO", "LIMITE_ALTO");
    }

    private static SubscriptionResponse assinatura(String nome, String valor, long dias) {
        return new SubscriptionResponse(1L, nome, bd(valor), bd(valor), Moeda.BRL, 1L, "Nubank", null, null, null,
                Periodicidade.MENSAL, HOJE.plusDays(dias), dias, 3, HOJE.minusDays(30), bd(valor), true, true, false);
    }

    @Test
    void assinaturasSomamPorMesEPorAno() {
        In in = new In();
        in.entradas = bd("5000");
        in.saidas = bd("100");
        in.subs.add(assinatura("Netflix", "55.90", 1));
        in.subs.add(assinatura("Spotify", "21.90", 15));
        List<Insight> out = InsightRules.gerar(in.build());
        Insight resumo = out.stream().filter(i -> i.codigo().equals("ASSINATURAS")).findFirst().orElseThrow();
        assertThat(resumo.titulo()).isEqualTo("2 assinaturas ativas");
        assertThat(resumo.mensagem()).isEqualTo("R$ 77,80 por mês");
        Insight hoje = out.stream().filter(i -> i.codigo().equals("ASSINATURA_HOJE")).findFirst().orElseThrow();
        assertThat(hoje.titulo()).isEqualTo("Netflix cobra amanhã");
    }

    @Test
    void parcelamentoTerminandoNoMes() {
        In in = new In();
        in.entradas = bd("5000");
        in.saidas = bd("100");
        in.parc.add(new InstallmentResponse(1L, "Geladeira", 1L, "Nubank", "Nubank", Moeda.BRL, null, null, null,
                MES.minusMonths(9).atDay(5), bd("3000"), 10, bd("300"), 9, bd("2700"), bd("300"),
                MES.atDay(5), MES.atDay(5), Status.ATIVO));
        Insight p = InsightRules.gerar(in.build()).stream()
                .filter(i -> i.codigo().equals("PARCELAS_TERMINANDO")).findFirst().orElseThrow();
        assertThat(p.titulo()).isEqualTo("Geladeira termina este mês");
        assertThat(p.mensagem()).contains("abril").contains("R$ 300,00");
    }

    @Test
    void ordenadoPorPrioridadeEVariacaoEstavelNoMes() {
        In in = new In();
        in.entradas = bd("4000");
        in.saidas = bd("3000");
        InsightInput a = in.build();
        List<Insight> primeira = InsightRules.gerar(a);
        List<Insight> segunda = InsightRules.gerar(a);
        assertThat(primeira).isEqualTo(segunda);
        for (int i = 1; i < primeira.size(); i++) {
            assertThat(primeira.get(i - 1).prioridade()).isGreaterThanOrEqualTo(primeira.get(i).prioridade());
        }
    }

    /** Uma ideia por aviso: sem travessão, e no máximo um número no título. */
    @Test
    void todoAvisoTemUmaIdeiaSo() {
        In in = new In();
        in.entradas = bd("5000");
        in.saidas = bd("1000");
        in.cats.add(new CategoryDelta(1L, "Restaurante", "prato", bd("600"), bd("300"), bd("300"), bd("100")));
        in.subs.add(assinatura("Netflix", "55.90", 1));
        in.subs.add(assinatura("Spotify", "21.90", 15));
        List<Insight> out = new java.util.ArrayList<>(InsightRules.gerar(in.build()));
        out.add(InsightRules.destaque(List.of(), in.build()));
        assertThat(out).isNotEmpty();
        java.util.regex.Pattern numero = java.util.regex.Pattern.compile("\\d+(?:[.,]\\d+)*");
        for (Insight i : out) {
            assertThat(i.titulo() + i.mensagem()).as(i.codigo()).doesNotContain("—");
            assertThat(numero.matcher(i.titulo()).results().count()).as(i.codigo() + ": " + i.titulo()).isLessThanOrEqualTo(1);
        }
    }
}
