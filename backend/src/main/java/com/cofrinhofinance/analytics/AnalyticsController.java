package com.cofrinhofinance.analytics;

import java.time.LocalDate;
import java.time.YearMonth;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.analytics.AnalyticsDtos.ByCategoryResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.DailyBalanceResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.MonthlyResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.SummaryResponse;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.owner.CurrentOwner;

/**
 * Todos aceitam accountId opcional. Datas no formato AAAA-MM-DD; em /monthly, AAAA-MM.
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
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.summary(currentOwner.id(), accountId, from, to);
    }

    /** Total por categoria (padrão: despesas do mês corrente). */
    @GetMapping("/by-category")
    ByCategoryResponse byCategory(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Tipo tipo) {
        return service.byCategory(currentOwner.id(), accountId, from, to, tipo);
    }

    /** Saldo ao fim de cada dia (padrão: últimos 30 dias). */
    @GetMapping("/daily-balance")
    DailyBalanceResponse dailyBalance(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.dailyBalance(currentOwner.id(), accountId, from, to);
    }

    /** Entradas vs. saídas por mês (padrão: últimos 12 meses). */
    @GetMapping("/monthly")
    MonthlyResponse monthly(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) @DateTimeFormat(pattern = "yyyy-MM") YearMonth from,
            @RequestParam(required = false) @DateTimeFormat(pattern = "yyyy-MM") YearMonth to) {
        return service.monthly(currentOwner.id(), accountId, from, to);
    }
}
