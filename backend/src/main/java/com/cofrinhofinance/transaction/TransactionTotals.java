package com.cofrinhofinance.transaction;

import java.math.BigDecimal;
import java.util.List;

import com.cofrinhofinance.common.Moeda;

/**
 * Totais da listagem filtrada, um por moeda (não somamos BRL com EUR).
 * receitas/despesas seguem a regra dos relatórios: sem transferências nem ocultas.
 */
public record TransactionTotals(List<PorMoeda> porMoeda) {

    public record PorMoeda(Moeda moeda, long quantidade, BigDecimal receitas, BigDecimal despesas,
                           BigDecimal resultado) {
    }
}
