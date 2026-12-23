package com.cofrinhofinance.analytics;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.account.AccountScope;
import com.cofrinhofinance.account.AccountScopes;
import com.cofrinhofinance.analytics.AnalyticsCalculator.Heatmap;
import com.cofrinhofinance.analytics.AnalyticsCalculator.Pace;
import com.cofrinhofinance.analytics.AnalyticsCalculator.Totals;
import com.cofrinhofinance.analytics.AnalyticsDtos.ByCategoryResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryComparisonResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryDelta;
import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryShare;
import com.cofrinhofinance.analytics.AnalyticsDtos.DailyBalanceResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.HeatmapResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.MonthlyResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.SpendingPaceResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.SummaryResponse;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;

/**
 * Análises de uma conta (accountId), das contas numa moeda (moeda) ou de todas
 * as contas do owner — neste caso, só se estiverem na mesma moeda.
 */
@Service
@Transactional(readOnly = true)
public class AnalyticsService {

    static final int MAX_DAYS = 731;    // ~2 anos de pontos diários
    static final int MAX_MONTHS = 120;  // 10 anos de pontos mensais
    static final int MAX_LIMIT = 50;

    private final AnalyticsRepository repo;
    private final AccountScopes scopes;
    private final Clock clock;

    public AnalyticsService(AnalyticsRepository repo, AccountScopes scopes, Clock clock) {
        this.repo = repo;
        this.scopes = scopes;
        this.clock = clock;
    }

    /** Padrão: mês corrente. */
    public SummaryResponse summary(Long ownerId, Long accountId, Moeda moeda, LocalDate from, LocalDate to) {
        return summary(ownerId, accountId, moeda, from, to, null);
    }

    /** Com {@code exibir}: tudo convertido para essa moeda pela cotação do app. */
    public SummaryResponse summary(Long ownerId, Long accountId, Moeda moeda, LocalDate from, LocalDate to, Moeda exibir) {
        AccountScope s = scopes.resolve(ownerId, accountId, moeda, exibir);
        Period p = period(from, to, monthStart(), monthEnd(), MAX_DAYS * 5);
        if (s.convertido()) {
            // cada moeda somada na própria moeda e convertida uma vez só (a mesma regra das telas:
            // o saldo de cada moeda vira a moeda pedida, arredondado, e aí soma)
            SummaryResponse total = null;
            for (Map.Entry<Moeda, List<Long>> e : porMoeda(s).entrySet()) {
                AccountScope daMoeda = new AccountScope(
                        s.accounts().stream().filter(a -> a.getMoeda() == e.getKey()).toList(), e.getKey());
                SummaryResponse r = summary(daMoeda, p);
                SummaryResponse c = new SummaryResponse(s.moeda(), p.from(), p.to(),
                        s.converter(r.saldoAnterior(), e.getKey()), s.converter(r.totalEntradas(), e.getKey()),
                        s.converter(r.totalSaidas(), e.getKey()), s.converter(r.resultado(), e.getKey()),
                        s.converter(r.saldo(), e.getKey()));
                total = total == null ? c : new SummaryResponse(s.moeda(), p.from(), p.to(),
                        total.saldoAnterior().add(c.saldoAnterior()), total.totalEntradas().add(c.totalEntradas()),
                        total.totalSaidas().add(c.totalSaidas()), total.resultado().add(c.resultado()),
                        total.saldo().add(c.saldo()));
            }
            return total;
        }
        return summary(s, p);
    }

    private SummaryResponse summary(AccountScope s, Period p) {
        BigDecimal opening = opening(s, p.from());
        Totals t = AnalyticsCalculator.sum(daily(s, p.from(), p.to()));
        return new SummaryResponse(s.moeda(), p.from(), p.to(), opening, t.entradas(), t.saidas(),
                t.resultado(), opening.add(t.liquido()));
    }

    /** Padrão: mês corrente, despesas, por categoria. */
    public ByCategoryResponse byCategory(Long ownerId, Long accountId, Moeda moeda, LocalDate from, LocalDate to,
                                         Tipo tipo, Nivel nivel) {
        return byCategory(ownerId, accountId, moeda, from, to, tipo, nivel, null);
    }

    /** Com {@code exibir}: tudo convertido para essa moeda pela cotação do app. */
    public ByCategoryResponse byCategory(Long ownerId, Long accountId, Moeda moeda, LocalDate from, LocalDate to,
                                         Tipo tipo, Nivel nivel, Moeda exibir) {
        AccountScope s = scopes.resolve(ownerId, accountId, moeda, exibir);
        Period p = period(from, to, monthStart(), monthEnd(), MAX_DAYS * 5);
        Tipo t = tipo == null ? Tipo.DESPESA : tipo;
        Nivel n = nivel == null ? Nivel.CATEGORIA : nivel;
        List<CategoryShare> shares = AnalyticsCalculator.shares(byCategory(s, t, p.from(), p.to()), n);
        return new ByCategoryResponse(s.moeda(), p.from(), p.to(), t, n, AnalyticsCalculator.total(shares), shares);
    }

    /** Padrão: últimos 30 dias (até hoje). */
    public DailyBalanceResponse dailyBalance(Long ownerId, Long accountId, Moeda moeda, LocalDate from, LocalDate to) {
        return dailyBalance(ownerId, accountId, moeda, from, to, null);
    }

    /** Com {@code exibir}: tudo convertido para essa moeda pela cotação do app. */
    public DailyBalanceResponse dailyBalance(Long ownerId, Long accountId, Moeda moeda, LocalDate from, LocalDate to, Moeda exibir) {
        AccountScope s = scopes.resolve(ownerId, accountId, moeda, exibir);
        LocalDate today = LocalDate.now(clock);
        Period p = period(from, to, today.minusDays(29), today, MAX_DAYS);
        BigDecimal opening = opening(s, p.from());
        return new DailyBalanceResponse(s.moeda(), p.from(), p.to(),
                AnalyticsCalculator.dailySeries(p.from(), p.to(), opening, daily(s, p.from(), p.to())));
    }

    /** Padrão: últimos 12 meses, incluindo o atual. */
    public MonthlyResponse monthly(Long ownerId, Long accountId, Moeda moeda, YearMonth from, YearMonth to) {
        return monthly(ownerId, accountId, moeda, from, to, null);
    }

    /** Com {@code exibir}: tudo convertido para essa moeda pela cotação do app. */
    public MonthlyResponse monthly(Long ownerId, Long accountId, Moeda moeda, YearMonth from, YearMonth to, Moeda exibir) {
        AccountScope s = scopes.resolve(ownerId, accountId, moeda, exibir);
        YearMonth current = YearMonth.now(clock);
        YearMonth f = from != null ? from : (to != null ? to : current).minusMonths(11);
        YearMonth t = to != null ? to : (from != null ? from.plusMonths(11) : current);
        if (f.isAfter(t)) {
            throw new BusinessException("Período inválido: 'from' é posterior a 'to'.");
        }
        if (ChronoUnit.MONTHS.between(f, t) + 1 > MAX_MONTHS) {
            throw new BusinessException("Período longo demais. O máximo é " + MAX_MONTHS + " meses.");
        }
        return new MonthlyResponse(s.moeda(), f, t,
                AnalyticsCalculator.monthlySeries(f, t, daily(s, f.atDay(1), t.atEndOfMonth())));
    }

    /** Gasto acumulado do mês × mês anterior. Padrão: mês corrente. */
    public SpendingPaceResponse spendingPace(Long ownerId, Long accountId, Moeda moeda, YearMonth mes) {
        return spendingPace(ownerId, accountId, moeda, mes, null);
    }

    /** Com {@code exibir}: tudo convertido para essa moeda pela cotação do app. */
    public SpendingPaceResponse spendingPace(Long ownerId, Long accountId, Moeda moeda, YearMonth mes, Moeda exibir) {
        AccountScope s = scopes.resolve(ownerId, accountId, moeda, exibir);
        YearMonth m = mes == null ? YearMonth.now(clock) : mes;
        YearMonth prev = m.minusMonths(1);
        Pace pace = AnalyticsCalculator.pace(m, LocalDate.now(clock),
                daily(s, m.atDay(1), m.atEndOfMonth()), daily(s, prev.atDay(1), prev.atEndOfMonth()));
        BigDecimal diff = pace.totalAtual().subtract(pace.totalAnteriorAteDia());
        return new SpendingPaceResponse(s.moeda(), m, pace.diaReferencia(), pace.totalAtual(),
                pace.totalAnteriorAteDia(), pace.totalAnterior(), diff,
                AnalyticsCalculator.variation(pace.totalAtual(), pace.totalAnteriorAteDia()), pace.dias());
    }

    /** Gastos por dia da semana e por dia. Padrão: mês corrente. */
    public HeatmapResponse heatmap(Long ownerId, Long accountId, Moeda moeda, LocalDate from, LocalDate to) {
        return heatmap(ownerId, accountId, moeda, from, to, null);
    }

    /** Com {@code exibir}: tudo convertido para essa moeda pela cotação do app. */
    public HeatmapResponse heatmap(Long ownerId, Long accountId, Moeda moeda, LocalDate from, LocalDate to, Moeda exibir) {
        AccountScope s = scopes.resolve(ownerId, accountId, moeda, exibir);
        Period p = period(from, to, monthStart(), monthEnd(), MAX_DAYS);
        Heatmap h = AnalyticsCalculator.heatmap(p.from(), p.to(), LocalDate.now(clock), daily(s, p.from(), p.to()));
        return new HeatmapResponse(s.moeda(), p.from(), p.to(), h.total(), h.mediaDiaria(), h.maiorGasto(),
                h.diasDaSemana(), h.dias());
    }

    /** Principais categorias do mês × mês anterior. Padrão: mês corrente, despesas, top 5. */
    public CategoryComparisonResponse categoryComparison(Long ownerId, Long accountId, Moeda moeda, YearMonth mes,
                                                         Tipo tipo, Nivel nivel, Integer limit) {
        return categoryComparison(ownerId, accountId, moeda, mes, tipo, nivel, limit, null);
    }

    /** Com {@code exibir}: tudo convertido para essa moeda pela cotação do app. */
    public CategoryComparisonResponse categoryComparison(Long ownerId, Long accountId, Moeda moeda, YearMonth mes,
                                                         Tipo tipo, Nivel nivel, Integer limit, Moeda exibir) {
        AccountScope s = scopes.resolve(ownerId, accountId, moeda, exibir);
        YearMonth m = mes == null ? YearMonth.now(clock) : mes;
        Tipo t = tipo == null ? Tipo.DESPESA : tipo;
        Nivel n = nivel == null ? Nivel.CATEGORIA : nivel;
        int lim = limit == null ? 5 : limit;
        if (lim < 1 || lim > MAX_LIMIT) {
            throw new BusinessException("limit deve estar entre 1 e " + MAX_LIMIT + ".");
        }
        // mês corrente: só até hoje (parcelas futuras ainda não são gasto)
        LocalDate hoje = LocalDate.now(clock);
        LocalDate fim = m.atEndOfMonth().isAfter(hoje) ? hoje : m.atEndOfMonth();
        List<CategoryTotal> atual = fim.isBefore(m.atDay(1)) ? List.of() : byCategory(s, t, m.atDay(1), fim);
        List<CategoryTotal> anterior = byCategory(s, t, m.minusMonths(1).atDay(1), m.minusMonths(1).atEndOfMonth());
        List<CategoryDelta> all = AnalyticsCalculator.compare(atual, anterior, n);
        return new CategoryComparisonResponse(s.moeda(), m, t, n,
                all.stream().map(CategoryDelta::atual).reduce(AnalyticsCalculator.ZERO, BigDecimal::add),
                all.stream().map(CategoryDelta::anterior).reduce(AnalyticsCalculator.ZERO, BigDecimal::add),
                all.stream().limit(lim).toList());
    }

    // ------------------------------------------------------------------ apoio

    private List<DailyTotals> daily(AccountScope s, LocalDate from, LocalDate to) {
        if (s.isEmpty()) {
            return List.of();
        }
        if (!s.convertido()) {
            return repo.dailyTotals(s.accountIds(), from, to);
        }
        // uma consulta por moeda, cada uma convertida, somadas dia a dia
        Map<LocalDate, DailyTotals> porDia = new TreeMap<>();
        porMoeda(s).forEach((m, ids) -> {
            for (DailyTotals d : repo.dailyTotals(ids, from, to)) {
                DailyTotals c = new DailyTotals(d.data(), s.converterExato(d.entradas(), m),
                        s.converterExato(d.saidas(), m), s.converterExato(d.liquido(), m), d.qtdSaidas());
                porDia.merge(d.data(), c, (a, b) -> new DailyTotals(a.data(), a.entradas().add(b.entradas()),
                        a.saidas().add(b.saidas()), a.liquido().add(b.liquido()), a.qtdSaidas() + b.qtdSaidas()));
            }
        });
        return List.copyOf(porDia.values());
    }

    private List<CategoryTotal> byCategory(AccountScope s, Tipo tipo, LocalDate from, LocalDate to) {
        if (s.isEmpty()) {
            return List.of();
        }
        if (!s.convertido()) {
            return repo.totalsByCategory(s.accountIds(), tipo, from, to);
        }
        Map<Long, CategoryTotal> porCategoria = new LinkedHashMap<>();
        porMoeda(s).forEach((m, ids) -> {
            for (CategoryTotal c : repo.totalsByCategory(ids, tipo, from, to)) {
                CategoryTotal conv = new CategoryTotal(c.categoryId(), c.nome(), c.icone(), c.grupoId(), c.grupoNome(),
                        c.grupoIcone(), s.converterExato(c.total(), m));
                porCategoria.merge(c.categoryId(), conv, (a, b) -> new CategoryTotal(a.categoryId(), a.nome(), a.icone(),
                        a.grupoId(), a.grupoNome(), a.grupoIcone(), a.total().add(b.total())));
            }
        });
        return List.copyOf(porCategoria.values());
    }

    /** Saldo no início de {@code from}: saldo inicial + tudo o que aconteceu antes. */
    private BigDecimal opening(AccountScope s, LocalDate from) {
        if (s.isEmpty()) {
            return s.saldoInicial().setScale(2);
        }
        BigDecimal before = BigDecimal.ZERO;
        if (!s.convertido()) {
            before = repo.netBefore(s.accountIds(), from);
        } else {
            for (Map.Entry<Moeda, List<Long>> e : porMoeda(s).entrySet()) {
                before = before.add(s.converter(repo.netBefore(e.getValue(), from), e.getKey()));
            }
        }
        return s.saldoInicial().add(before).setScale(2);
    }

    private static Map<Moeda, List<Long>> porMoeda(AccountScope s) {
        Map<Moeda, List<Long>> m = new EnumMap<>(Moeda.class);
        for (var a : s.accounts()) {
            m.computeIfAbsent(a.getMoeda(), k -> new ArrayList<>()).add(a.getId());
        }
        return m;
    }

    private Period period(LocalDate from, LocalDate to, LocalDate defFrom, LocalDate defTo, int maxDays) {
        LocalDate f = from;
        LocalDate t = to;
        if (f == null && t == null) {
            f = defFrom;
            t = defTo;
        } else if (f == null) {
            f = t.minusDays(ChronoUnit.DAYS.between(defFrom, defTo));
        } else if (t == null) {
            t = f.plusDays(ChronoUnit.DAYS.between(defFrom, defTo));
        }
        if (f.isAfter(t)) {
            throw new BusinessException("Período inválido: 'from' é posterior a 'to'.");
        }
        if (ChronoUnit.DAYS.between(f, t) + 1 > maxDays) {
            throw new BusinessException("Período longo demais. O máximo é " + maxDays + " dias.");
        }
        return new Period(f, t);
    }

    private LocalDate monthStart() {
        return YearMonth.now(clock).atDay(1);
    }

    private LocalDate monthEnd() {
        return YearMonth.now(clock).atEndOfMonth();
    }

    private record Period(LocalDate from, LocalDate to) {
    }
}
