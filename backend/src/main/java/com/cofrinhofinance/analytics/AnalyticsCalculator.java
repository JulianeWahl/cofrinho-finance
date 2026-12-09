package com.cofrinhofinance.analytics;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryDelta;
import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryShare;
import com.cofrinhofinance.analytics.AnalyticsDtos.DailyPoint;
import com.cofrinhofinance.analytics.AnalyticsDtos.DayAmount;
import com.cofrinhofinance.analytics.AnalyticsDtos.MonthlyPoint;
import com.cofrinhofinance.analytics.AnalyticsDtos.PacePoint;
import com.cofrinhofinance.analytics.AnalyticsDtos.WeekdayPoint;

/** Cálculos puros (sem banco) das análises — fáceis de testar isoladamente. */
final class AnalyticsCalculator {

    private static final BigDecimal HUNDRED = new BigDecimal("100");
    static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);
    private static final String[] DIAS_DA_SEMANA = {"seg", "ter", "qua", "qui", "sex", "sáb", "dom"};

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
        Map<LocalDate, DailyTotals> byDate = byDate(days);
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

    // -------------------------------------------------------------- categorias

    /** Participação de cada categoria no total, do maior para o menor (nível CATEGORIA). */
    static List<CategoryShare> shares(List<CategoryTotal> totals) {
        return shares(totals, Nivel.CATEGORIA);
    }

    /**
     * Participação no total, do maior para o menor. No nível GRUPO, as subcategorias
     * são somadas no grupo e aparecem em {@code subcategorias} (gastos lançados
     * direto no grupo aparecem como uma subcategoria com o nome do próprio grupo).
     * Percentuais com 2 casas, sempre sobre o total geral (podem somar 99,99 ou 100,01).
     */
    static List<CategoryShare> shares(List<CategoryTotal> totals, Nivel nivel) {
        BigDecimal grand = totals.stream().map(CategoryTotal::total).reduce(ZERO, BigDecimal::add);
        if (nivel == Nivel.CATEGORIA) {
            return sortShares(totals.stream()
                    .map(c -> new CategoryShare(c.categoryId(), c.nome(), c.icone(), c.total(),
                            percent(c.total(), grand), List.of()))
                    .toList());
        }
        Map<Long, List<CategoryTotal>> porGrupo = totals.stream()
                .collect(Collectors.groupingBy(CategoryTotal::idDoGrupo, LinkedHashMap::new, Collectors.toList()));
        List<CategoryShare> grupos = new ArrayList<>();
        for (List<CategoryTotal> membros : porGrupo.values()) {
            CategoryTotal any = membros.getFirst();
            BigDecimal soma = membros.stream().map(CategoryTotal::total).reduce(ZERO, BigDecimal::add);
            List<CategoryShare> subs = sortShares(membros.stream()
                    .map(c -> new CategoryShare(c.categoryId(), c.nome(), c.icone(), c.total(),
                            percent(c.total(), grand), List.of()))
                    .toList());
            grupos.add(new CategoryShare(any.idDoGrupo(), any.nomeDoGrupo(), any.iconeDoGrupo(), soma,
                    percent(soma, grand), subs));
        }
        return sortShares(grupos);
    }

    static BigDecimal total(List<CategoryShare> shares) {
        return shares.stream().map(CategoryShare::total).reduce(ZERO, BigDecimal::add);
    }

    /**
     * Compara o mês com o anterior por categoria (ou grupo), do maior gasto atual
     * para o menor. Categorias que só existiam no mês anterior aparecem com atual 0.
     */
    static List<CategoryDelta> compare(List<CategoryTotal> atual, List<CategoryTotal> anterior, Nivel nivel) {
        record Key(Long id, String nome, String icone) {
        }
        Function<CategoryTotal, Key> key = nivel == Nivel.GRUPO
                ? c -> new Key(c.idDoGrupo(), c.nomeDoGrupo(), c.iconeDoGrupo())
                : c -> new Key(c.categoryId(), c.nome(), c.icone());
        Map<Long, Key> keys = new LinkedHashMap<>();
        Map<Long, BigDecimal> now = new LinkedHashMap<>();
        Map<Long, BigDecimal> before = new LinkedHashMap<>();
        for (CategoryTotal c : atual) {
            Key k = key.apply(c);
            keys.putIfAbsent(k.id(), k);
            now.merge(k.id(), c.total(), BigDecimal::add);
        }
        for (CategoryTotal c : anterior) {
            Key k = key.apply(c);
            keys.putIfAbsent(k.id(), k);
            before.merge(k.id(), c.total(), BigDecimal::add);
        }
        return keys.values().stream()
                .map(k -> {
                    BigDecimal a = now.getOrDefault(k.id(), ZERO);
                    BigDecimal b = before.getOrDefault(k.id(), ZERO);
                    return new CategoryDelta(k.id(), k.nome(), k.icone(), a, b, a.subtract(b), variation(a, b));
                })
                .sorted(Comparator.comparing(CategoryDelta::atual).reversed()
                        .thenComparing(Comparator.comparing(CategoryDelta::anterior).reversed())
                        .thenComparing(CategoryDelta::nome, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    // ---------------------------------------------------------- ritmo de gastos

    record Pace(int diaReferencia, BigDecimal totalAtual, BigDecimal totalAnteriorAteDia,
                BigDecimal totalAnterior, List<PacePoint> dias) {
    }

    /**
     * Gasto acumulado dia a dia do mês {@code mes} e do anterior. O dia de
     * referência é hoje (mês corrente), o último dia (mês passado) ou 0 (futuro).
     */
    static Pace pace(YearMonth mes, LocalDate hoje, List<DailyTotals> doMes, List<DailyTotals> doAnterior) {
        YearMonth atualMes = YearMonth.from(hoje);
        int ref = mes.isBefore(atualMes) ? mes.lengthOfMonth() : mes.equals(atualMes) ? hoje.getDayOfMonth() : 0;
        BigDecimal[] cumAtual = cumulative(mes, doMes);
        YearMonth prev = mes.minusMonths(1);
        BigDecimal[] cumAnterior = cumulative(prev, doAnterior);

        List<PacePoint> dias = new ArrayList<>();
        for (int d = 1; d <= mes.lengthOfMonth(); d++) {
            dias.add(new PacePoint(d,
                    d <= ref ? cumAtual[d] : null,
                    d <= prev.lengthOfMonth() ? cumAnterior[d] : null));
        }
        BigDecimal totalAtual = cumAtual[ref];
        BigDecimal anteriorAteDia = cumAnterior[Math.min(ref, prev.lengthOfMonth())];
        return new Pace(ref, totalAtual, anteriorAteDia, cumAnterior[prev.lengthOfMonth()], dias);
    }

    /** Índice 0 = antes do dia 1 (zero); índice d = acumulado até o dia d. */
    private static BigDecimal[] cumulative(YearMonth mes, List<DailyTotals> days) {
        Map<LocalDate, DailyTotals> byDate = byDate(days);
        BigDecimal[] cum = new BigDecimal[mes.lengthOfMonth() + 1];
        cum[0] = ZERO;
        for (int d = 1; d <= mes.lengthOfMonth(); d++) {
            DailyTotals t = byDate.get(mes.atDay(d));
            cum[d] = cum[d - 1].add(t == null ? ZERO : t.saidas());
        }
        return cum;
    }

    // ----------------------------------------------------------- mapa de calor

    record Heatmap(BigDecimal total, BigDecimal mediaDiaria, DayAmount maiorGasto,
                   List<WeekdayPoint> diasDaSemana, List<DayAmount> dias) {
    }

    /**
     * Gastos por dia da semana e por dia. A média diária divide o total pelos dias
     * já decorridos do período (de {@code from} até hoje ou {@code to}).
     */
    static Heatmap heatmap(LocalDate from, LocalDate to, LocalDate hoje, List<DailyTotals> days) {
        Map<LocalDate, DailyTotals> byDate = byDate(days);
        BigDecimal[] porDia = new BigDecimal[7];
        long[] qtd = new long[7];
        Arrays.fill(porDia, ZERO);
        List<DayAmount> dias = new ArrayList<>();
        BigDecimal total = ZERO;
        DayAmount maior = null;
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            DailyTotals t = byDate.get(d);
            BigDecimal v = t == null ? ZERO : t.saidas();
            long q = t == null ? 0 : t.qtdSaidas();
            int i = d.getDayOfWeek().getValue() - 1;
            porDia[i] = porDia[i].add(v);
            qtd[i] += q;
            total = total.add(v);
            DayAmount day = new DayAmount(d, v, q);
            dias.add(day);
            if (v.signum() > 0 && (maior == null || v.compareTo(maior.total()) > 0)) {
                maior = day;
            }
        }
        List<WeekdayPoint> semana = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            semana.add(new WeekdayPoint(DayOfWeek.of(i + 1).getValue(), DIAS_DA_SEMANA[i], porDia[i], qtd[i],
                    percent(porDia[i], total)));
        }
        LocalDate fimDecorrido = to.isBefore(hoje) ? to : hoje;
        long decorridos = fimDecorrido.isBefore(from) ? 0 : ChronoUnit.DAYS.between(from, fimDecorrido) + 1;
        BigDecimal media = decorridos == 0 ? ZERO
                : total.divide(BigDecimal.valueOf(decorridos), 2, RoundingMode.HALF_UP);
        return new Heatmap(total, media, maior, semana, dias);
    }

    // ------------------------------------------------------------------ apoio

    /** {@code part} em % de {@code whole}, 2 casas; 0 se o todo é zero. */
    static BigDecimal percent(BigDecimal part, BigDecimal whole) {
        return whole.signum() == 0 ? ZERO : part.multiply(HUNDRED).divide(whole, 2, RoundingMode.HALF_UP);
    }

    /** Variação de {@code base} para {@code atual} em %, 2 casas; null sem base. */
    static BigDecimal variation(BigDecimal atual, BigDecimal base) {
        return base.signum() == 0 ? null
                : atual.subtract(base).multiply(HUNDRED).divide(base, 2, RoundingMode.HALF_UP);
    }

    private static List<CategoryShare> sortShares(List<CategoryShare> list) {
        return list.stream()
                .sorted(Comparator.comparing(CategoryShare::total).reversed()
                        .thenComparing(CategoryShare::nome, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    private static Map<LocalDate, DailyTotals> byDate(List<DailyTotals> days) {
        return days.stream().collect(Collectors.toMap(DailyTotals::data, Function.identity()));
    }
}
