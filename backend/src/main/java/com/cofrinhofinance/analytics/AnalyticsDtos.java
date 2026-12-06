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

    /**
     * @param percentual    participação no total do período
     * @param subcategorias só no nível GRUPO (vazia no nível CATEGORIA)
     */
    public record CategoryShare(Long categoryId, String nome, String icone, BigDecimal total,
                                BigDecimal percentual, List<CategoryShare> subcategorias) {
    }

    public record ByCategoryResponse(Moeda moeda, LocalDate from, LocalDate to, Tipo tipo, Nivel nivel,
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

    // ---------------------------------------------------------- ritmo de gastos

    /**
     * Gasto acumulado dia a dia: mês consultado × mês anterior.
     *
     * @param atual    acumulado até o dia; null nos dias que ainda não chegaram
     * @param anterior acumulado do mês anterior; null se o mês anterior não tem esse dia
     */
    public record PacePoint(int dia, BigDecimal atual, BigDecimal anterior) {
    }

    /**
     * @param diaReferencia        hoje (mês corrente) ou o último dia (mês passado)
     * @param totalAtual           gasto do mês até o dia de referência
     * @param totalAnteriorAteDia  gasto do mês anterior até o mesmo dia
     * @param totalAnterior        gasto do mês anterior inteiro
     * @param diferenca            totalAtual − totalAnteriorAteDia (negativo = gastando menos)
     * @param variacaoPercentual   diferenca / totalAnteriorAteDia; null se não há base
     */
    public record SpendingPaceResponse(Moeda moeda, YearMonth mes, int diaReferencia,
                                       BigDecimal totalAtual, BigDecimal totalAnteriorAteDia,
                                       BigDecimal totalAnterior, BigDecimal diferenca,
                                       BigDecimal variacaoPercentual, List<PacePoint> dias) {
    }

    // ----------------------------------------------------------- mapa de calor

    /** @param diaSemana 1 = segunda … 7 = domingo (ISO-8601) */
    public record WeekdayPoint(int diaSemana, String nome, BigDecimal total, long quantidade,
                               BigDecimal percentual) {
    }

    public record DayAmount(LocalDate data, BigDecimal total, long quantidade) {
    }

    /**
     * @param mediaDiaria total ÷ dias já decorridos do período
     * @param maiorGasto  dia com mais gasto; null se não houve gastos
     * @param dias        um ponto por dia do período (para um calendário)
     */
    public record HeatmapResponse(Moeda moeda, LocalDate from, LocalDate to, BigDecimal total,
                                  BigDecimal mediaDiaria, DayAmount maiorGasto,
                                  List<WeekdayPoint> diasDaSemana, List<DayAmount> dias) {
    }

    // ------------------------------------------------ comparação por categoria

    /** @param variacaoPercentual null quando a categoria não teve gasto no mês anterior */
    public record CategoryDelta(Long categoryId, String nome, String icone, BigDecimal atual,
                                BigDecimal anterior, BigDecimal diferenca, BigDecimal variacaoPercentual) {
    }

    public record CategoryComparisonResponse(Moeda moeda, YearMonth mes, Tipo tipo, Nivel nivel,
                                             BigDecimal total, BigDecimal totalAnterior,
                                             List<CategoryDelta> categorias) {
    }
}
