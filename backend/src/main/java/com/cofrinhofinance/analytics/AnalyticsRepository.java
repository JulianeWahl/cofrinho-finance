package com.cofrinhofinance.analytics;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.transaction.Transaction;

/** Consultas agregadas (somente leitura) sobre transações. */
interface AnalyticsRepository extends Repository<Transaction, Long> {

    /** Entradas e saídas por dia, só dos dias com movimento. */
    @Query("""
            select new com.cofrinhofinance.analytics.DailyTotals(t.data,
                   sum(case when t.tipo = com.cofrinhofinance.common.Tipo.RECEITA then t.valor else 0 end),
                   sum(case when t.tipo = com.cofrinhofinance.common.Tipo.DESPESA then t.valor else 0 end))
            from Transaction t
            where t.account.id in :accountIds and t.data between :from and :to
            group by t.data
            order by t.data
            """)
    List<DailyTotals> dailyTotals(Collection<Long> accountIds, LocalDate from, LocalDate to);

    /** Movimento líquido (receitas − despesas) anterior a uma data. */
    @Query("""
            select coalesce(sum(case when t.tipo = com.cofrinhofinance.common.Tipo.RECEITA then t.valor else -t.valor end), 0)
            from Transaction t
            where t.account.id in :accountIds and t.data < :before
            """)
    BigDecimal netBefore(Collection<Long> accountIds, LocalDate before);

    @Query("""
            select new com.cofrinhofinance.analytics.CategoryTotal(c.id, c.nome, sum(t.valor))
            from Transaction t join t.category c
            where t.account.id in :accountIds and t.tipo = :tipo and t.data between :from and :to
            group by c.id, c.nome
            """)
    List<CategoryTotal> totalsByCategory(Collection<Long> accountIds, Tipo tipo, LocalDate from, LocalDate to);
}
