package com.cofrinhofinance.cambio;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;

import com.cofrinhofinance.common.Moeda;

/**
 * Cotações de referência do Banco Central Europeu (pelo Frankfurter, público e sem chave).
 * Só reserva: vale quando a PTAX do Banco Central não está disponível.
 */
public interface BceApi {

    /** Reais por unidade de cada moeda, na data de referência. Erro de rede: exceção. */
    Taxas atuais();

    record Taxas(LocalDate data, Map<Moeda, BigDecimal> reaisPor) {
    }
}
