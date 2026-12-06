package com.cofrinhofinance.account;

import java.math.BigDecimal;

import com.cofrinhofinance.common.Moeda;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Criação de conta. saldoInicial é opcional (padrão 0) e pode ser negativo
 * (num cartão, é a dívida já existente). tipo é opcional (padrão CORRENTE).
 * limite, diaFechamento e diaVencimento são obrigatórios só para CARTAO e
 * proibidos nos demais tipos.
 */
public record AccountRequest(
        @NotBlank @Size(max = 60) String nome,
        @NotNull Moeda moeda,
        @Digits(integer = 13, fraction = 2) BigDecimal saldoInicial,
        TipoConta tipo,
        @Size(max = 60) String instituicao,
        @DecimalMin("0") @Digits(integer = 13, fraction = 2) BigDecimal limite,
        @Min(1) @Max(31) Short diaFechamento,
        @Min(1) @Max(31) Short diaVencimento) {

    /** Conta corrente simples (usada pelo bot). */
    public AccountRequest(String nome, Moeda moeda, BigDecimal saldoInicial) {
        this(nome, moeda, saldoInicial, null, null, null, null, null);
    }
}
