package com.cofrinhofinance.account;

import java.math.BigDecimal;

import com.cofrinhofinance.common.Moeda;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Criação de conta. saldoInicial é opcional (padrão 0) e pode ser negativo. */
public record AccountRequest(
        @NotBlank @Size(max = 60) String nome,
        @NotNull Moeda moeda,
        @Digits(integer = 13, fraction = 2) BigDecimal saldoInicial) {
}
