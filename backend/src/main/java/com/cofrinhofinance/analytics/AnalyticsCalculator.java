package com.cofrinhofinance.analytics;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryShare;
import com.cofrinhofinance.analytics.AnalyticsDtos.DailyPoint;
import com.cofrinhofinance.analytics.AnalyticsDtos.MonthlyPoint;

/** Cálculos puros (sem banco) das análises — fáceis de testar isoladamente. */
final class AnalyticsCalculator {

    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);

    private AnalyticsCalculator() {
    }

    /**
     * @param liquido variação real do saldo (inclui transferências e ocultas),
     *                que pode diferir de {@link #resultado()}
     */
    record Totals(BigDecimal entradas, BigDecimal saidas, BigDecimal liquido) {
        BigDecimal resultado() {
            return entradas.subtract(saidas);
        }
    }

    static Totals sum(List<DailyTotals> days) {
        BigDecimal in = ZERO;
        BigDecimal out = ZERO;
        BigDecimal net = ZERO;
        for (DailyTotals d : days) {
            in = in.add(d.entradas());
            out = out.add(d.saidas());
            net = net.add(d.liquido());
        }
        return new Totals(in, out, net);
    }

    /**
     * Série diária de {@code from} a {@code to} (inclusive), preenchendo dias sem
     * movimento, com o saldo acumulado a partir de {@code opening}. O saldo usa o
     * movimento líquido total; entradas/saídas mostram só o que entra nos relatórios.
     */
    static List<DailyPoint> dailySeries(LocalDate from, LocalDate to, BigDecimal opening, List<DailyTotals> days) {
        Map<LocalDate, DailyTotals> byDate = days.stream()
                .collect(Collectors.toMap(DailyTotals::data, Function.identity()));
        List<DailyPoint> series = new ArrayList<>();
        BigDecimal saldo = opening.setScale(2, RoundingMode.UNNECESSARY);
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            DailyTotals t = byDate.get(d);
            BigDecimal in = t == null ? ZERO : t.entradas();
            BigDecimal out = t == null ? ZERO : t.saidas();
            saldo = saldo.add(t == null ? ZERO : t.liquido());
            series.add(new DailyPoint(d, in, out, saldo));
        }
        return series;
    }

    /** Agrupa totais diários por mês, de {@code from} a {@code to}, incluindo meses vazios. */
    static List<MonthlyPoint> monthlySeries(YearMonth from, YearMonth to, List<DailyTotals> days) {
        Map<YearMonth, BigDecimal[]> acc = new LinkedHashMap<>();
        for (YearMonth m = from; !m.isAfter(to); m = m.plusMonths(1)) {
            acc.put(m, new BigDecimal[] {ZERO, ZERO});
        }
        for (DailyTotals d : days) {
            BigDecimal[] v = acc.get(YearMonth.from(d.data()));
            if (v != null) {
                v[0] = v[0].add(d.entradas());
                v[1] = v[1].add(d.saidas());
            }
        }
        return acc.entrySet().stream()
                .map(e -> new MonthlyPoint(e.getKey(), e.getValue()[0], e.getValue()[1],
                        e.getValue()[0].subtract(e.getValue()[1])))
                .toList();
    }

    /**
     * Participação de cada categoria no total, do maior para o menor.
     * Percentuais com 2 casas (podem somar 99,99 ou 100,01 por arredondamento).
     */
    static List<CategoryShare> shares(List<CategoryTotal> totals) {
        BigDecimal grand = totals.stream().map(CategoryTotal::total).reduce(ZERO, BigDecimal::add);
        return totals.stream()
                .sorted(Comparator.comparing(CategoryTotal::total).reversed()
                        .thenComparing(CategoryTotal::nome, String.CASE_INSENSITIVE_ORDER))
                .map(c -> new CategoryShare(c.categoryId(), c.nome(), c.total(),
                        grand.signum() == 0 ? ZERO
                                : c.total().multiply(HUNDRED).divide(grand, 2, RoundingMode.HALF_UP)))
                .toList();
    }

    static BigDecimal total(List<CategoryShare> shares) {
        return shares.stream().map(CategoryShare::total).reduce(ZERO, BigDecimal::add);
    }
}
