package com.cofrinhofinance.analytics;

import java.time.LocalDate;
import java.time.YearMonth;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.analytics.AnalyticsDtos.ByCategoryResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryComparisonResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.DailyBalanceResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.HeatmapResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.MonthlyResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.SpendingPaceResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.SummaryResponse;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.owner.CurrentOwner;

/**
 * Todos aceitam accountId ou moeda opcionais. Datas AAAA-MM-DD; meses AAAA-MM.
 */
@RestController
@RequestMapping("/api/analytics")
class AnalyticsController {

    private final AnalyticsService service;
    private final CurrentOwner currentOwner;

    AnalyticsController(AnalyticsService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    /** Saldo, entradas e saídas no período (padrão: mês corrente). */
    @GetMapping("/summary")
    SummaryResponse summary(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) Moeda moeda,
            @RequestParam(required = false) Moeda exibir,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.summary(currentOwner.id(), accountId, moeda, from, to, exibir);
    }

    /** Total por categoria ou grupo (padrão: despesas do mês corrente, por categoria). */
    @GetMapping("/by-category")
    ByCategoryResponse byCategory(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) Moeda moeda,
            @RequestParam(required = false) Moeda exibir,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Tipo tipo,
            @RequestParam(required = false) Nivel nivel) {
        return service.byCategory(currentOwner.id(), accountId, moeda, from, to, tipo, nivel, exibir);
    }

    /** Saldo ao fim de cada dia (padrão: últimos 30 dias). */
    @GetMapping("/daily-balance")
    DailyBalanceResponse dailyBalance(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) Moeda moeda,
            @RequestParam(required = false) Moeda exibir,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.dailyBalance(currentOwner.id(), accountId, moeda, from, to, exibir);
    }

    /** Entradas vs. saídas por mês (padrão: últimos 12 meses). */
    @GetMapping("/monthly")
    MonthlyResponse monthly(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) Moeda moeda,
            @RequestParam(required = false) Moeda exibir,
            @RequestParam(required = false) @DateTimeFormat(pattern = "yyyy-MM") YearMonth from,
            @RequestParam(required = false) @DateTimeFormat(pattern = "yyyy-MM") YearMonth to) {
        return service.monthly(currentOwner.id(), accountId, moeda, from, to, exibir);
    }

    /** Gasto acumulado do mês × mês anterior (padrão: mês corrente). */
    @GetMapping("/spending-pace")
    SpendingPaceResponse spendingPace(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) Moeda moeda,
            @RequestParam(required = false) Moeda exibir,
            @RequestParam(required = false) @DateTimeFormat(pattern = "yyyy-MM") YearMonth mes) {
        return service.spendingPace(currentOwner.id(), accountId, moeda, mes, exibir);
    }

    /** Gastos por dia da semana e por dia (padrão: mês corrente). */
    @GetMapping("/heatmap")
    HeatmapResponse heatmap(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) Moeda moeda,
            @RequestParam(required = false) Moeda exibir,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.heatmap(currentOwner.id(), accountId, moeda, from, to, exibir);
    }

    /** Principais categorias do mês × mês anterior (padrão: mês corrente, despesas, top 5). */
    @GetMapping("/category-comparison")
    CategoryComparisonResponse categoryComparison(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) Moeda moeda,
            @RequestParam(required = false) Moeda exibir,
            @RequestParam(required = false) @DateTimeFormat(pattern = "yyyy-MM") YearMonth mes,
            @RequestParam(required = false) Tipo tipo,
            @RequestParam(required = false) Nivel nivel,
            @RequestParam(required = false) Integer limit) {
        return service.categoryComparison(currentOwner.id(), accountId, moeda, mes, tipo, nivel, limit, exibir);
    }
}
