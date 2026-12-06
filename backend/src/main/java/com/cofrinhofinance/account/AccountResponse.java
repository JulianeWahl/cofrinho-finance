package com.cofrinhofinance.account;

import java.math.BigDecimal;

import com.cofrinhofinance.common.Moeda;

/**
 * Conta com saldo atual. Num cartão o saldo é negativo quando há dívida, e
 * limiteDisponivel = limite + saldoAtual. Campos de cartão são null nas demais.
 */
public record AccountResponse(
        Long id,
        String nome,
        Moeda moeda,
        TipoConta tipo,
        String instituicao,
        BigDecimal saldoInicial,
        BigDecimal saldoAtual,
        BigDecimal limite,
        BigDecimal limiteDisponivel,
        Short diaFechamento,
        Short diaVencimento) {

    static AccountResponse of(Account a, BigDecimal saldoAtual) {
        return new AccountResponse(a.getId(), a.getNome(), a.getMoeda(), a.getTipo(), a.getInstituicao(),
                a.getSaldoInicial(), saldoAtual,
                a.getLimite(),
                a.isCartao() ? a.getLimite().add(saldoAtual) : null,
                a.getDiaFechamento(), a.getDiaVencimento());
    }
}
