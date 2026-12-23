package com.cofrinhofinance.account;

import java.math.BigDecimal;

import com.cofrinhofinance.common.Moeda;

/**
 * Conta com o saldo de hoje (lançamentos com data futura ainda não contam).
 * Num cartão o saldo é negativo quando há dívida, e limiteDisponivel = limite +
 * saldo com tudo lançado (parcelas futuras também ocupam o limite, como no banco).
 * Campos de cartão são null nas demais. gatinho é o ícone da conta (1 a 10, como o avatar).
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
        Short diaVencimento,
        int gatinho) {

    static AccountResponse of(Account a, BigDecimal saldoAtual, BigDecimal saldoComprometido) {
        return new AccountResponse(a.getId(), a.getNome(), a.getMoeda(), a.getTipo(), a.getInstituicao(),
                a.getSaldoInicial(), saldoAtual,
                a.getLimite(),
                a.isCartao() ? a.getLimite().add(saldoComprometido) : null,
                a.getDiaFechamento(), a.getDiaVencimento(), a.getGatinho());
    }
}
