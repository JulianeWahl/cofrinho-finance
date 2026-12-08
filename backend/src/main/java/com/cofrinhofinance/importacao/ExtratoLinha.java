package com.cofrinhofinance.importacao;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Um lançamento vindo de fora (OFX, Open Finance), antes de virar transação.
 *
 * @param idExterno identificador estável na origem (evita importar duas vezes)
 * @param valor     com sinal: negativo = saiu dinheiro, positivo = entrou
 */
public record ExtratoLinha(String idExterno, LocalDate data, BigDecimal valor, String descricao) {
}
