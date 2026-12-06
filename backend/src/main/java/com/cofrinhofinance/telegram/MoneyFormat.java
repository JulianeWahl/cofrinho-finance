package com.cofrinhofinance.telegram;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.Currency;
import java.util.Locale;

import com.cofrinhofinance.common.Moeda;

/** "R$ 1.234,56" / "€ 1.234,56" no padrão brasileiro. */
final class MoneyFormat {

    private static final Locale PT_BR = Locale.of("pt", "BR");

    private MoneyFormat() {
    }

    static String format(BigDecimal value, Moeda moeda) {
        NumberFormat nf = NumberFormat.getCurrencyInstance(PT_BR);
        nf.setCurrency(Currency.getInstance(moeda.name()));
        // o JDK usa espaço não separável; no Telegram fica melhor um espaço comum
        return nf.format(value).replace(' ', ' ').replace(' ', ' ');
    }
}
