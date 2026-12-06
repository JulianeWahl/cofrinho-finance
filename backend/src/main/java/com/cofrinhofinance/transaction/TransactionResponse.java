package com.cofrinhofinance.transaction;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;

public record TransactionResponse(
        Long id,
        Long accountId,
        String accountNome,
        Moeda moeda,
        Long categoryId,
        String categoryNome,
        Tipo tipo,
        BigDecimal valor,
        String descricao,
        LocalDate data,
        Instant criadoEm) {

    static TransactionResponse of(Transaction t) {
        return new TransactionResponse(
                t.getId(),
                t.getAccount().getId(),
                t.getAccount().getNome(),
                t.getAccount().getMoeda(),
                t.getCategory().getId(),
                t.getCategory().getNome(),
                t.getTipo(),
                t.getValor(),
                t.getDescricao(),
                t.getData(),
                t.getCriadoEm());
    }
}
