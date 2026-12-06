package com.cofrinhofinance.analytics;

import java.math.BigDecimal;

/** Projeção: total de uma categoria no período. */
public record CategoryTotal(Long categoryId, String nome, BigDecimal total) {
}
