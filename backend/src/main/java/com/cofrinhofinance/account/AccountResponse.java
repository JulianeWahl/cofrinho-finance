package com.cofrinhofinance.account;

import java.math.BigDecimal;

import com.cofrinhofinance.common.Moeda;

public record AccountResponse(Long id, String nome, Moeda moeda, BigDecimal saldoInicial, BigDecimal saldoAtual) {

    static AccountResponse of(Account a, BigDecimal saldoAtual) {
        return new AccountResponse(a.getId(), a.getNome(), a.getMoeda(), a.getSaldoInicial(), saldoAtual);
    }
}
