package com.cofrinhofinance.transaction;

import org.springframework.data.jpa.domain.Specification;

/** Fragmento do repositório: totais agregados sobre a mesma Specification da listagem. */
public interface TransactionTotalsQuery {

    TransactionTotals totals(Specification<Transaction> spec);
}
