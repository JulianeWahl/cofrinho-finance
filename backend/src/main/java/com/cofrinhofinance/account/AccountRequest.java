package com.cofrinhofinance.account;

import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.common.validacao.Valor;
import java.math.BigDecimal;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.owner.Owner;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Criação de conta. saldoInicial é opcional (padrão 0) e pode ser negativo
 * (num cartão, é a dívida já existente). tipo é opcional (padrão CORRENTE).
 * limite, diaFechamento e diaVencimento são obrigatórios só para CARTAO e
 * proibidos nos demais tipos. gatinho é opcional (1 a 10): sem ele, a conta nasce
 * com um gatinho livre sorteado.
 */
public record AccountRequest(
        @NotBlank(message = Limites.MSG_OBRIGATORIO) @Size(max = Limites.NOME, message = Limites.MSG_NOME) String nome,
        @NotNull Moeda moeda,
        @Valor(sinal = Valor.Sinal.QUALQUER) BigDecimal saldoInicial,
        TipoConta tipo,
        @Size(max = Limites.NOME, message = Limites.MSG_NOME) String instituicao,
        @Valor(sinal = Valor.Sinal.ZERO_OU_MAIS) BigDecimal limite,
        @Min(value = 1, message = Limites.MSG_DIA) @Max(value = 31, message = Limites.MSG_DIA) Short diaFechamento,
        @Min(value = 1, message = Limites.MSG_DIA) @Max(value = 31, message = Limites.MSG_DIA) Short diaVencimento,
        @Min(value = 1, message = AccountRequest.MSG_GATINHO)
        @Max(value = Owner.AVATARES, message = AccountRequest.MSG_GATINHO) Integer gatinho) {

    public static final String MSG_GATINHO = "Escolha um dos 10 gatinhos.";

    /** Conta corrente simples (usada pelo bot). */
    public AccountRequest(String nome, Moeda moeda, BigDecimal saldoInicial) {
        this(nome, moeda, saldoInicial, null, null, null, null, null, null);
    }

    /** Sem escolher o gatinho (a conta nasce com um livre). */
    public AccountRequest(String nome, Moeda moeda, BigDecimal saldoInicial, TipoConta tipo, String instituicao,
                          BigDecimal limite, Short diaFechamento, Short diaVencimento) {
        this(nome, moeda, saldoInicial, tipo, instituicao, limite, diaFechamento, diaVencimento, null);
    }
}
