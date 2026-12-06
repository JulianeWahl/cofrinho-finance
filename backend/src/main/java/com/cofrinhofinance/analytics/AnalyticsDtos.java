package com.cofrinhofinance.analytics;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;

/**
 * Respostas da API de analytics. Todos os valores estão na {@code moeda} indicada
 * (a das contas consultadas); conversão para exibição fica a cargo do frontend.
 */
public final class AnalyticsDtos {

    private AnalyticsDtos() {
    }

    /**
     * @param saldoAnterior saldo no fim do dia anterior a {@code from}
     * @param resultado     totalEntradas − totalSaidas (sem transferências nem ocultas)
     * @param saldo         saldo no fim de {@code to}; inclui transferências e ocultas,
     *                      então pode diferir de saldoAnterior + resultado
     */
    public record SummaryResponse(Moeda moeda, LocalDate from, LocalDate to,
                                  BigDecimal saldoAnterior, BigDecimal totalEntradas,
                                  BigDecimal totalSaidas, BigDecimal resultado, BigDecimal saldo) {
    }

    public record CategoryShare(Long categoryId, String nome, BigDecimal total, BigDecimal percentual) {
    }

    public record ByCategoryResponse(Moeda moeda, LocalDate from, LocalDate to, Tipo tipo,
                                     BigDecimal total, List<CategoryShare> categorias) {
    }

    /** Um ponto por dia do período, inclusive dias sem movimento. */
    public record DailyPoint(LocalDate data, BigDecimal entradas, BigDecimal saidas, BigDecimal saldo) {
    }

    public record DailyBalanceResponse(Moeda moeda, LocalDate from, LocalDate to, List<DailyPoint> dias) {
    }

    /** Um ponto por mês do período, inclusive meses sem movimento. */
    public record MonthlyPoint(YearMonth mes, BigDecimal entradas, BigDecimal saidas, BigDecimal resultado) {
    }

    public record MonthlyResponse(Moeda moeda, YearMonth from, YearMonth to, List<MonthlyPoint> meses) {
    }
}
