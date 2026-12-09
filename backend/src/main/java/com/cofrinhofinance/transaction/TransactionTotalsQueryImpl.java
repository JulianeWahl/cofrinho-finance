package com.cofrinhofinance.transaction;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.data.jpa.domain.Specification;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;

import jakarta.persistence.EntityManager;
import jakarta.persistence.Tuple;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;

/** Implementação do fragmento (o Spring Data encontra pelo sufixo "Impl"). */
class TransactionTotalsQueryImpl implements TransactionTotalsQuery {

    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);

    private final EntityManager em;

    TransactionTotalsQueryImpl(EntityManager em) {
        this.em = em;
    }

    @Override
    public TransactionTotals totals(Specification<Transaction> spec) {
        CriteriaBuilder cb = em.getCriteriaBuilder();
        CriteriaQuery<Tuple> q = cb.createTupleQuery();
        Root<Transaction> t = q.from(Transaction.class);
        Path<Moeda> moeda = t.get("account").get("moeda");

        Predicate noRelatorio = cb.and(cb.isFalse(t.get("oculta")), cb.isNull(t.get("transferId")));
        q.multiselect(moeda, cb.count(t),
                        sumIf(cb, t, cb.and(noRelatorio, cb.equal(t.get("tipo"), Tipo.RECEITA))),
                        sumIf(cb, t, cb.and(noRelatorio, cb.equal(t.get("tipo"), Tipo.DESPESA))))
                .where(spec.toPredicate(t, q, cb))
                .groupBy(moeda)
                .orderBy(cb.asc(moeda));

        List<TransactionTotals.PorMoeda> rows = em.createQuery(q).getResultList().stream()
                .map(r -> {
                    BigDecimal in = scale(r.get(2, BigDecimal.class));
                    BigDecimal out = scale(r.get(3, BigDecimal.class));
                    return new TransactionTotals.PorMoeda(r.get(0, Moeda.class), r.get(1, Long.class),
                            in, out, in.subtract(out));
                })
                .toList();
        return new TransactionTotals(rows);
    }

    private static Expression<BigDecimal> sumIf(CriteriaBuilder cb, Root<Transaction> t, Predicate cond) {
        Expression<BigDecimal> caseExpr = cb.<BigDecimal>selectCase()
                .when(cond, t.<BigDecimal>get("valor"))
                .otherwise(ZERO);
        return cb.sum(caseExpr);
    }

    private static BigDecimal scale(BigDecimal v) {
        return v == null ? ZERO : v.setScale(2);
    }
}
