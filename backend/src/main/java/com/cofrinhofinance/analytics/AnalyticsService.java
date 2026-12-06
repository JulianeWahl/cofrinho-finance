package com.cofrinhofinance.analytics;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountRepository;
import com.cofrinhofinance.account.AccountService;
import com.cofrinhofinance.analytics.AnalyticsCalculator.Totals;
import com.cofrinhofinance.analytics.AnalyticsDtos.ByCategoryResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryShare;
import com.cofrinhofinance.analytics.AnalyticsDtos.DailyBalanceResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.MonthlyResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.SummaryResponse;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;

/**
 * Análises de uma conta (accountId) ou de todas as contas do owner — neste caso,
 * só se todas estiverem na mesma moeda (não somamos BRL com EUR).
 */
@Service
@Transactional(readOnly = true)
public class AnalyticsService {

    static final int MAX_DAYS = 731;    // ~2 anos de pontos diários
    static final int MAX_MONTHS = 120;  // 10 anos de pontos mensais

    private final AnalyticsRepository repo;
    private final AccountRepository accounts;
    private final AccountService accountService;
    private final Clock clock;

    public AnalyticsService(AnalyticsRepository repo, AccountRepository accounts,
                            AccountService accountService, Clock clock) {
        this.repo = repo;
        this.accounts = accounts;
        this.accountService = accountService;
        this.clock = clock;
    }

    /** Padrão: mês corrente. */
    public SummaryResponse summary(Long ownerId, Long accountId, LocalDate from, LocalDate to) {
        Scope s = scope(ownerId, accountId);
        Period p = period(from, to, monthStart(), monthEnd(), MAX_DAYS * 5);
        BigDecimal opening = opening(s, p.from());
        Totals t = s.isEmpty() ? AnalyticsCalculator.sum(List.of())
                : AnalyticsCalculator.sum(repo.dailyTotals(s.accountIds(), p.from(), p.to()));
        return new SummaryResponse(s.moeda(), p.from(), p.to(), opening, t.entradas(), t.saidas(),
                t.resultado(), opening.add(t.resultado()));
    }

    /** Padrão: mês corrente, despesas. */
    public ByCategoryResponse byCategory(Long ownerId, Long accountId, LocalDate from, LocalDate to, Tipo tipo) {
        Scope s = scope(ownerId, accountId);
        Period p = period(from, to, monthStart(), monthEnd(), MAX_DAYS * 5);
        Tipo t = tipo == null ? Tipo.DESPESA : tipo;
        List<CategoryShare> shares = s.isEmpty() ? List.of()
                : AnalyticsCalculator.shares(repo.totalsByCategory(s.accountIds(), t, p.from(), p.to()));
        return new ByCategoryResponse(s.moeda(), p.from(), p.to(), t, AnalyticsCalculator.total(shares), shares);
    }

    /** Padrão: últimos 30 dias (até hoje). */
    public DailyBalanceResponse dailyBalance(Long ownerId, Long accountId, LocalDate from, LocalDate to) {
        Scope s = scope(ownerId, accountId);
        LocalDate today = LocalDate.now(clock);
        Period p = period(from, to, today.minusDays(29), today, MAX_DAYS);
        BigDecimal opening = opening(s, p.from());
        List<DailyTotals> days = s.isEmpty() ? List.of() : repo.dailyTotals(s.accountIds(), p.from(), p.to());
        return new DailyBalanceResponse(s.moeda(), p.from(), p.to(),
                AnalyticsCalculator.dailySeries(p.from(), p.to(), opening, days));
    }

    /** Padrão: últimos 12 meses, incluindo o atual. */
    public MonthlyResponse monthly(Long ownerId, Long accountId, YearMonth from, YearMonth to) {
        Scope s = scope(ownerId, accountId);
        YearMonth current = YearMonth.now(clock);
        YearMonth f = from != null ? from : (to != null ? to : current).minusMonths(11);
        YearMonth t = to != null ? to : (from != null ? from.plusMonths(11) : current);
        if (f.isAfter(t)) {
            throw new BusinessException("Período inválido: 'from' é posterior a 'to'.");
        }
        if (ChronoUnit.MONTHS.between(f, t) + 1 > MAX_MONTHS) {
            throw new BusinessException("Período longo demais: máximo de " + MAX_MONTHS + " meses.");
        }
        List<DailyTotals> days = s.isEmpty() ? List.of()
                : repo.dailyTotals(s.accountIds(), f.atDay(1), t.atEndOfMonth());
        return new MonthlyResponse(s.moeda(), f, t, AnalyticsCalculator.monthlySeries(f, t, days));
    }

    // ------------------------------------------------------------------ apoio

    /** Contas consideradas: a informada (se do owner) ou todas, desde que numa moeda só. */
    private Scope scope(Long ownerId, Long accountId) {
        List<Account> list = accountId != null
                ? List.of(accountService.require(ownerId, accountId))
                : accounts.findByOwnerIdOrderByIdAsc(ownerId);
        Set<Moeda> moedas = list.stream().map(Account::getMoeda).collect(Collectors.toCollection(TreeSet::new));
        if (moedas.size() > 1) {
            throw new BusinessException("As contas estão em moedas diferentes (" + moedas.stream().map(Enum::name)
                    .collect(Collectors.joining(", ")) + "). Informe accountId para analisar uma conta.");
        }
        BigDecimal saldoInicial = list.stream().map(Account::getSaldoInicial).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new Scope(list.stream().map(Account::getId).toList(),
                moedas.isEmpty() ? null : moedas.iterator().next(), saldoInicial);
    }

    /** Saldo no início de {@code from}: saldo inicial + tudo o que aconteceu antes. */
    private BigDecimal opening(Scope s, LocalDate from) {
        BigDecimal before = s.isEmpty() ? BigDecimal.ZERO : repo.netBefore(s.accountIds(), from);
        return s.saldoInicial().add(before).setScale(2);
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
            throw new BusinessException("Período longo demais: máximo de " + maxDays + " dias.");
        }
        return new Period(f, t);
    }

    private LocalDate monthStart() {
        return YearMonth.now(clock).atDay(1);
    }

    private LocalDate monthEnd() {
        return YearMonth.now(clock).atEndOfMonth();
    }

    private record Scope(List<Long> accountIds, Moeda moeda, BigDecimal saldoInicial) {
        boolean isEmpty() {
            return accountIds.isEmpty();
        }
    }

    private record Period(LocalDate from, LocalDate to) {
    }
}
