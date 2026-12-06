package com.cofrinhofinance.account;

import java.math.BigDecimal;
import java.util.List;

import com.cofrinhofinance.common.Moeda;

/**
 * Conjunto de contas analisado junto — sempre numa moeda só (não somamos BRL com EUR).
 *
 * @param moeda null só quando o owner ainda não tem contas
 */
public record AccountScope(List<Account> accounts, Moeda moeda) {

    public List<Long> accountIds() {
        return accounts.stream().map(Account::getId).toList();
    }

    public BigDecimal saldoInicial() {
        return accounts.stream().map(Account::getSaldoInicial).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    public boolean isEmpty() {
        return accounts.isEmpty();
    }
}
