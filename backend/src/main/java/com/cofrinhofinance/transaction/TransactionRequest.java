package com.cofrinhofinance.transaction;

import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.common.validacao.Valor;
import com.cofrinhofinance.common.validacao.DataDeLancamento;
import java.math.BigDecimal;
import java.time.LocalDate;

import com.cofrinhofinance.common.Tipo;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Criação/edição de transação.
 * tipo é opcional: se omitido, vem da categoria; se informado, precisa bater com ela.
 * data é opcional: padrão = hoje no fuso da aplicação.
 */
public record TransactionRequest(
        @NotNull Long accountId,
        @NotNull Long categoryId,
        Tipo tipo,
        @NotNull @Valor BigDecimal valor,
        @Size(max = Limites.DESCRICAO, message = Limites.MSG_DESCRICAO) String descricao,
        @DataDeLancamento LocalDate data) {
}
