package com.cofrinhofinance.account;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

import com.cofrinhofinance.common.Moeda;

/**
 * Conjunto de contas analisado junto. Sem conversão pedida fica sempre numa moeda só
 * (não somamos BRL com EUR); com "exibir" cada moeda é convertida antes de somar.
 *
 * @param moeda   moeda dos valores devolvidos; null só quando o owner ainda não tem contas
 * @param fatores quanto vale 1 de cada moeda das contas em {@code moeda} (null: sem conversão)
 */
public record AccountScope(List<Account> accounts, Moeda moeda, Map<Moeda, BigDecimal> fatores) {

    public AccountScope(List<Account> accounts, Moeda moeda) {
        this(accounts, moeda, null);
    }

    public List<Long> accountIds() {
        return accounts.stream().map(Account::getId).toList();
    }

    /** Saldo inicial somado (convertido, se for o caso). */
    public BigDecimal saldoInicial() {
        return accounts.stream().map(a -> converter(a.getSaldoInicial(), a.getMoeda()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    public boolean isEmpty() {
        return accounts.isEmpty();
    }

    /** true se as contas estão em mais de uma moeda ou em outra moeda que a pedida. */
    public boolean convertido() {
        return fatores != null;
    }

    /**
     * O valor de uma moeda na moeda do escopo, sem arredondar: somas de vários dias
     * só arredondam na tela, e batem com o total da moeda convertido de uma vez.
     */
    public BigDecimal converterExato(BigDecimal valor, Moeda de) {
        if (fatores == null || de == moeda) {
            return valor;
        }
        return valor.multiply(fatores.get(de));
    }

    /** O valor de uma moeda na moeda do escopo (2 casas). */
    public BigDecimal converter(BigDecimal valor, Moeda de) {
        if (fatores == null || de == moeda) {
            return valor;
        }
        return valor.multiply(fatores.get(de)).setScale(2, RoundingMode.HALF_UP);
    }
}
