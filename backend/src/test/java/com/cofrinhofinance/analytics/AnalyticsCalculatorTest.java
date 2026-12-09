package com.cofrinhofinance.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryShare;
import com.cofrinhofinance.analytics.AnalyticsDtos.DailyPoint;
import com.cofrinhofinance.analytics.AnalyticsDtos.MonthlyPoint;

class AnalyticsCalculatorTest {

    private static DailyTotals day(String date, String in, String out) {
        BigDecimal i = new BigDecimal(in);
        BigDecimal o = new BigDecimal(out);
        return new DailyTotals(LocalDate.parse(date), i, o, i.subtract(o));
    }

    private static BigDecimal bd(String v) {
        return new BigDecimal(v);
    }

    @Test
    void somaEntradasESaidas() {
        var t = AnalyticsCalculator.sum(List.of(day("2026-11-01", "10.50", "3.25"), day("2026-11-02", "0", "1.25")));
        assertThat(t.entradas()).isEqualByComparingTo("10.50");
        assertThat(t.saidas()).isEqualByComparingTo("4.50");
        assertThat(t.resultado()).isEqualByComparingTo("6.00");
    }

    @Test
    void somaVaziaEhZero() {
        var t = AnalyticsCalculator.sum(List.of());
        assertThat(t.entradas()).isEqualByComparingTo("0");
        assertThat(t.resultado()).isEqualByComparingTo("0");
    }

    @Test
    void serieDiariaPreencheDiasSemMovimentoEAcumulaSaldo() {
        List<DailyPoint> s = AnalyticsCalculator.dailySeries(
                LocalDate.parse("2026-11-01"), LocalDate.parse("2026-11-04"), bd("1200.00"),
                List.of(day("2026-11-01", "0", "150.00"), day("2026-11-03", "3000.00", "30.50")));

        assertThat(s).extracting(DailyPoint::data).containsExactly(
                LocalDate.parse("2026-11-01"), LocalDate.parse("2026-11-02"),
                LocalDate.parse("2026-11-03"), LocalDate.parse("2026-11-04"));
        assertThat(s).extracting(DailyPoint::saldo).usingElementComparator(BigDecimal::compareTo)
                .containsExactly(bd("1050"), bd("1050"), bd("4019.50"), bd("4019.50"));
        assertThat(s.get(1).entradas()).isEqualByComparingTo("0");
        assertThat(s.get(1).saidas()).isEqualByComparingTo("0");
    }

    @Test
    void serieDiariaDeUmDiaSo() {
        List<DailyPoint> s = AnalyticsCalculator.dailySeries(
                LocalDate.parse("2026-11-01"), LocalDate.parse("2026-11-01"), bd("-50.00"), List.of());
        assertThat(s).singleElement().satisfies(p -> assertThat(p.saldo()).isEqualByComparingTo("-50"));
    }

    @Test
    void serieMensalAgrupaPorMesEIncluiMesesVazios() {
        List<MonthlyPoint> m = AnalyticsCalculator.monthlySeries(YearMonth.of(2026, 10), YearMonth.of(2027, 1),
                List.of(day("2026-10-31", "200", "0"),
                        day("2026-11-01", "0", "150"),
                        day("2026-11-30", "3000", "30.50"),
                        day("2027-01-15", "0", "10")));

        assertThat(m).extracting(MonthlyPoint::mes).containsExactly(
                YearMonth.of(2026, 10), YearMonth.of(2026, 11), YearMonth.of(2026, 12), YearMonth.of(2027, 1));
        assertThat(m.get(1).entradas()).isEqualByComparingTo("3000");
        assertThat(m.get(1).saidas()).isEqualByComparingTo("180.50");
        assertThat(m.get(1).resultado()).isEqualByComparingTo("2819.50");
        assertThat(m.get(2).entradas()).isEqualByComparingTo("0");
        assertThat(m.get(3).resultado()).isEqualByComparingTo("-10");
    }

    @Test
    void serieMensalIgnoraDiasForaDoIntervalo() {
        List<MonthlyPoint> m = AnalyticsCalculator.monthlySeries(YearMonth.of(2026, 11), YearMonth.of(2026, 11),
                List.of(day("2026-10-31", "999", "0"), day("2026-11-05", "1", "0")));
        assertThat(m).singleElement().satisfies(p -> assertThat(p.entradas()).isEqualByComparingTo("1"));
    }

    @Test
    void participacaoPorCategoriaOrdenadaComPercentual() {
        List<CategoryShare> s = AnalyticsCalculator.shares(List.of(
                new CategoryTotal(2L, "Restaurante", bd("50.00")),
                new CategoryTotal(1L, "Mercado", bd("130.50"))));

        assertThat(s).extracting(CategoryShare::nome).containsExactly("Mercado", "Restaurante");
        assertThat(s.get(0).percentual()).isEqualByComparingTo("72.30");
        assertThat(s.get(1).percentual()).isEqualByComparingTo("27.70");
        assertThat(AnalyticsCalculator.total(s)).isEqualByComparingTo("180.50");
    }

    @Test
    void participacaoSemDadosNaoDividePorZero() {
        assertThat(AnalyticsCalculator.shares(List.of())).isEmpty();
        assertThat(AnalyticsCalculator.total(List.of())).isEqualByComparingTo("0");
    }
}
