package com.cofrinhofinance.analytics;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Projeção: entradas e saídas de um dia. */
public record DailyTotals(LocalDate data, BigDecimal entradas, BigDecimal saidas) {
}
