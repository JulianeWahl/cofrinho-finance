package com.cofrinhofinance.insight;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryComparisonResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.HeatmapResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.SpendingPaceResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.SummaryResponse;
import com.cofrinhofinance.card.CardDtos.CardResponse;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentResponse;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionResponse;

/**
 * Tudo o que as regras de insight precisam, já calculado e filtrado para o
 * escopo (conta ou moeda). Cartões, assinaturas e parcelamentos vêm vazios
 * quando o mês analisado não é o corrente.
 */
record InsightInput(
        YearMonth mes,
        LocalDate hoje,
        Moeda moeda,
        SummaryResponse resumo,
        SpendingPaceResponse ritmo,
        HeatmapResponse calor,
        CategoryComparisonResponse categorias,
        List<SubscriptionResponse> assinaturas,
        List<CardResponse> cartoes,
        List<InstallmentResponse> parcelamentos) {

    boolean mesCorrente() {
        return mes.equals(YearMonth.from(hoje));
    }

    /** Mês já terminou, ou está na reta final (comparações com o mês inteiro fazem sentido). */
    boolean mesQuaseCompleto() {
        return mes.isBefore(YearMonth.from(hoje)) || hoje.getDayOfMonth() >= 25;
    }
}
