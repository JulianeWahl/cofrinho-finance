package com.cofrinhofinance.transaction;

import java.math.BigDecimal;

/** Projeção: movimento líquido (receitas − despesas) de uma conta. */
public record AccountMovement(Long accountId, BigDecimal net) {
}
