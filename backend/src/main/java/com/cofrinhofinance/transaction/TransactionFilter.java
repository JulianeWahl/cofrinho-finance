package com.cofrinhofinance.transaction;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Texto;
import com.cofrinhofinance.common.Tipo;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;

/**
 * Filtros opcionais da listagem de transações. Período inclusivo nas duas pontas.
 *
 * @param moeda          só transações de contas nessa moeda (ex.: "todas em reais")
 * @param categoryIds    a categoria pedida e, se for um grupo, as subcategorias dele
 * @param q              busca na descrição e no nome da categoria, sem diferenciar
 *                       maiúsculas nem acentos
 * @param incluirOcultas sem isso, transações ocultas não aparecem
 */
public record TransactionFilter(Long accountId, Moeda moeda, Collection<Long> categoryIds, Tipo tipo, LocalDate from,
                                LocalDate to, String q, boolean incluirOcultas) {

    /** Specification sempre restrita ao owner; demais filtros só se informados. */
    Specification<Transaction> toSpecification(Long ownerId) {
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            p.add(cb.equal(root.get("account").get("owner").get("id"), ownerId));
            if (accountId != null) {
                p.add(cb.equal(root.get("account").get("id"), accountId));
            }
            if (moeda != null) {
                p.add(cb.equal(root.get("account").get("moeda"), moeda));
            }
            if (categoryIds != null && !categoryIds.isEmpty()) {
                p.add(root.get("category").get("id").in(categoryIds));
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
            if (!incluirOcultas) {
                p.add(cb.isFalse(root.get("oculta")));
            }
            if (StringUtils.hasText(q)) {
                String pattern = "%" + escapeLike(Texto.normalize(q)) + "%";
                Expression<String> descricao = unaccentLower(cb, cb.coalesce(root.get("descricao"), ""));
                Expression<String> categoria = unaccentLower(cb,
                        cb.coalesce(root.join("category", JoinType.LEFT).get("nome"), ""));
                p.add(cb.or(cb.like(descricao, pattern, '\\'), cb.like(categoria, pattern, '\\')));
            }
            return cb.and(p.toArray(Predicate[]::new));
        };
    }

    private static Expression<String> unaccentLower(CriteriaBuilder cb, Expression<String> e) {
        return cb.function("unaccent", String.class, cb.lower(e));
    }

    private static String escapeLike(String s) {
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
