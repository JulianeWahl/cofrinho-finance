package com.cofrinhofinance.importacao;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Um lançamento vindo de fora (OFX, Open Finance), antes de virar transação.
 *
 * @param idExterno identificador estável na origem (evita importar duas vezes)
 * @param valor     com sinal: negativo = saiu dinheiro, positivo = entrou
 * @param tipoBanco tipo informado pelo banco (TRNTYPE do OFX: DEBIT, CREDIT, PAYMENT, XFER...), pode faltar
 */
public record ExtratoLinha(String idExterno, LocalDate data, BigDecimal valor, String descricao, String tipoBanco) {

    public ExtratoLinha(String idExterno, LocalDate data, BigDecimal valor, String descricao) {
        this(idExterno, data, valor, descricao, null);
    }
}
