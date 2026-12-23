package com.cofrinhofinance.telegram;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.cofrinhofinance.card.CardDtos.CardResponse;
import com.cofrinhofinance.card.CardDtos.InvoiceSummary;
import com.cofrinhofinance.card.CicloFatura;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentResponse;
import com.cofrinhofinance.installment.InstallmentDtos.Status;
import com.cofrinhofinance.recurring.Periodicidade;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionResponse;

class DailyNoticesTest {

    private static final LocalDate HOJE = LocalDate.of(2026, 12, 8);

    @Test
    void semNadaParaAvisar() {
        assertThat(DailyNotices.linhas(HOJE, List.of(), List.of(), List.of())).isEmpty();
    }

    @Test
    void faturaFechadaVencendoEmAte3Dias() {
        List<String> linhas = DailyNotices.linhas(HOJE, List.of(
                cartao("Nubank", fechada("800.00", 0)),
                cartao("Inter", fechada("120.50", 1)),
                cartao("C6", fechada("99.00", 3)),
                cartao("Longe", fechada("50.00", 4)),
                cartao("Vencida", fechada("50.00", -1)),
                cartao("Zerada", fechada("0", 1)),
                cartao("SemFechada", null)), List.of(), List.of());

        assertThat(linhas).containsExactly(
                "💳 Fatura do Nubank (R$ 800,00) vence hoje",
                "💳 Fatura do Inter (R$ 120,50) vence amanhã",
                "💳 Fatura do C6 (R$ 99,00) vence em 3 dias (11/12)");
    }

    @Test
    void assinaturaQueCobraAmanhaEUltimaParcela() {
        List<String> linhas = DailyNotices.linhas(HOJE, List.of(),
                List.of(assinatura("Streaming", 1, true), assinatura("Música", 2, true), assinatura("Antiga", 1, false)),
                List.of(parcelamento("Fone", HOJE), parcelamento("Geladeira", HOJE.plusMonths(3))));

        assertThat(linhas).containsExactly(
                "🔁 Streaming cobra amanhã: R$ 39,90",
                "🎉 Hoje é a última parcela de Fone (R$ 120,00)");
    }

    @Test
    void investimentoVencendoEm30_7_1DiaOuHoje() {
        List<String> linhas = DailyNotices.vencimentos(HOJE, List.of(
                investimento("CDB A", HOJE.plusDays(30)),
                investimento("LCI B", HOJE.plusDays(7)),
                investimento("Tesouro C", HOJE.plusDays(1)),
                investimento("CDB D", HOJE),
                investimento("CDB E", HOJE.plusDays(8)),
                investimento("Sem data", null)));

        assertThat(linhas).containsExactly(
                "📅 CDB A (R$ 1.000,00) vence em 30 dias (07/01)",
                "📅 LCI B (R$ 1.000,00) vence em 7 dias (15/12)",
                "📅 Tesouro C (R$ 1.000,00) vence amanhã",
                "📅 CDB D (R$ 1.000,00) vence hoje");
    }

    // ---------------------------------------------------------------- dados

    private static com.cofrinhofinance.patrimonio.Investimento investimento(String nome, LocalDate vencimento) {
        var i = com.cofrinhofinance.patrimonio.Investimento.manual(1L, java.time.Instant.now());
        i.atualizar(nome, com.cofrinhofinance.patrimonio.TipoInvestimento.RENDA_FIXA, Moeda.BRL,
                new BigDecimal("1000.00"), null, null, vencimento, null, java.time.Instant.now());
        return i;
    }

    private static InvoiceSummary fechada(String total, long dias) {
        LocalDate venc = HOJE.plusDays(dias);
        return new InvoiceSummary(YearMonth.from(venc), venc.minusDays(37), venc.minusDays(8), venc.minusDays(7),
                venc, new BigDecimal(total), 3, CicloFatura.Status.FECHADA, dias);
    }

    private static CardResponse cartao(String nome, InvoiceSummary fechada) {
        return new CardResponse(1L, nome, nome, Moeda.BRL, new BigDecimal("5000"), BigDecimal.ZERO,
                new BigDecimal("5000"), BigDecimal.ZERO, 3, 10, BigDecimal.ZERO, null, fechada);
    }

    private static SubscriptionResponse assinatura(String nome, long dias, boolean ativo) {
        BigDecimal v = new BigDecimal("39.90");
        return new SubscriptionResponse(1L, nome, v, v, Moeda.BRL, 1L, "Conta", 1L, "Assinaturas", "🔁",
                Periodicidade.MENSAL, HOJE.plusDays(dias), dias, 3, null, v, false, ativo, false);
    }

    private static InstallmentResponse parcelamento(String nome, LocalDate ultima) {
        return new InstallmentResponse(1L, nome, 1L, "Nubank", "Nubank", Moeda.BRL, 1L, "Compras", "🛍️",
                ultima.minusMonths(9), new BigDecimal("1200"), 10, new BigDecimal("120.00"), 9,
                new BigDecimal("1080"), new BigDecimal("120"), ultima, ultima, Status.ATIVO);
    }
}
