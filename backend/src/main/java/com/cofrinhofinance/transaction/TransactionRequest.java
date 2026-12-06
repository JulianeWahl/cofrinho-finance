package com.cofrinhofinance.transaction;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.cofrinhofinance.common.Tipo;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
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
        @NotNull @DecimalMin(value = "0.01", message = "deve ser maior que zero")
        @Digits(integer = 13, fraction = 2, message = "deve ter no máximo 2 casas decimais") BigDecimal valor,
        @Size(max = 255) String descricao,
        LocalDate data) {
}
