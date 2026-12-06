package com.cofrinhofinance.transaction;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.springframework.data.jpa.domain.Specification;

import com.cofrinhofinance.common.Tipo;

import jakarta.persistence.criteria.Predicate;

/** Filtros opcionais da listagem de transações. Período inclusivo nas duas pontas. */
public record TransactionFilter(Long accountId, Long categoryId, Tipo tipo, LocalDate from, LocalDate to) {

    /** Specification sempre restrita ao owner; demais filtros só se informados. */
    Specification<Transaction> toSpecification(Long ownerId) {
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            p.add(cb.equal(root.get("account").get("owner").get("id"), ownerId));
            if (accountId != null) {
                p.add(cb.equal(root.get("account").get("id"), accountId));
            }
            if (categoryId != null) {
                p.add(cb.equal(root.get("category").get("id"), categoryId));
            }
            if (tipo != null) {
                p.add(cb.equal(root.get("tipo"), tipo));
            }
            if (from != null) {
                p.add(cb.greaterThanOrEqualTo(root.get("data"), from));
            }
            if (to != null) {
                p.add(cb.lessThanOrEqualTo(root.get("data"), to));
            }
            return cb.and(p.toArray(Predicate[]::new));
        };
    }
}
