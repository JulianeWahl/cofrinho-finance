package com.cofrinhofinance.analytics;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Projeção: movimento de um dia.
 *
 * @param entradas  receitas que entram nos relatórios (sem transferências nem ocultas)
 * @param saidas    despesas que entram nos relatórios (idem)
 * @param liquido   receitas − despesas de TUDO, inclusive transferências e
 *                  ocultas: é o que de fato altera o saldo
 * @param qtdSaidas quantidade de despesas que entram nos relatórios
 */
public record DailyTotals(LocalDate data, BigDecimal entradas, BigDecimal saidas, BigDecimal liquido, Long qtdSaidas) {

    /** Atalho para testes e dias sem contagem. */
    public DailyTotals(LocalDate data, BigDecimal entradas, BigDecimal saidas, BigDecimal liquido) {
        this(data, entradas, saidas, liquido, saidas.signum() == 0 ? 0L : 1L);
    }
}
