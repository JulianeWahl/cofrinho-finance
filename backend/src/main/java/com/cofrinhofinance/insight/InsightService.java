package com.cofrinhofinance.insight;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Set;
import java.util.function.Predicate;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.account.AccountScope;
import com.cofrinhofinance.account.AccountScopes;
import com.cofrinhofinance.analytics.AnalyticsService;
import com.cofrinhofinance.analytics.Nivel;
import com.cofrinhofinance.card.CardService;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.installment.InstallmentService;
import com.cofrinhofinance.recurring.SubscriptionService;

/** Junta os números do mês e passa pelas regras de {@link InsightRules}. */
@Service
public class InsightService {

    private final AccountScopes scopes;
    private final AnalyticsService analytics;
    private final SubscriptionService subscriptions;
    private final InstallmentService installments;
    private final CardService cards;
    private final Clock clock;

    public InsightService(AccountScopes scopes, AnalyticsService analytics, SubscriptionService subscriptions,
                          InstallmentService installments, CardService cards, Clock clock) {
        this.scopes = scopes;
        this.analytics = analytics;
        this.subscriptions = subscriptions;
        this.installments = installments;
        this.cards = cards;
        this.clock = clock;
    }

    public record InsightsResponse(Moeda moeda, YearMonth mes, Insight destaque, List<Insight> insights) {
    }

    /** Padrão: mês corrente. Mesmas regras de escopo das análises (accountId ou moeda). */
    @Transactional
    public InsightsResponse insights(Long ownerId, Long accountId, Moeda moeda, YearMonth mes) {
        AccountScope scope = scopes.resolve(ownerId, accountId, moeda);
        LocalDate hoje = LocalDate.now(clock);
        YearMonth m = mes == null ? YearMonth.from(hoje) : mes;
        Long id = accountId;
        Moeda md = scope.moeda();
        Set<Long> ids = Set.copyOf(scope.accountIds());
        boolean corrente = m.equals(YearMonth.from(hoje));
        Predicate<Long> noEscopo = ids::contains;

        // no mês corrente, só o que já aconteceu (parcelas futuras não contam como gasto)
        LocalDate fim = corrente ? hoje : m.atEndOfMonth();
        InsightInput in = new InsightInput(m, hoje, md,
                analytics.summary(ownerId, id, md, m.atDay(1), fim),
                analytics.spendingPace(ownerId, id, md, m),
                analytics.heatmap(ownerId, id, md, m.atDay(1), fim),
                analytics.categoryComparison(ownerId, id, md, m, Tipo.DESPESA, Nivel.CATEGORIA, 50),
                corrente ? subscriptions.list(ownerId).itens().stream()
                        .filter(s -> noEscopo.test(s.accountId())).toList() : List.of(),
                corrente ? cards.list(ownerId).stream().filter(c -> noEscopo.test(c.id())).toList() : List.of(),
                corrente ? installments.list(ownerId, null).itens().stream()
                        .filter(p -> noEscopo.test(p.accountId())).toList() : List.of());

        List<Insight> list = InsightRules.gerar(in);
        return new InsightsResponse(md, m, InsightRules.destaque(list, in), list);
    }
}
