package com.cofrinhofinance.common;

import java.util.Locale;
import java.util.Optional;

/** Moedas suportadas nas contas. Cada conta tem a sua e os valores nunca se misturam sem conversão. */
public enum Moeda {
    BRL,
    EUR,
    USD;

    /** "eur", " USD " → a moeda; código que o cofrinho não acompanha (ou vazio) → vazio. */
    public static Optional<Moeda> de(String codigo) {
        if (codigo == null || codigo.isBlank()) {
            return Optional.empty();
        }
        try {
            return Optional.of(valueOf(codigo.strip().toUpperCase(Locale.ROOT)));
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
