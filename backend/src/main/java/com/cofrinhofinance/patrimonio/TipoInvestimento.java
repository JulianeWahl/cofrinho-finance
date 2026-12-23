package com.cofrinhofinance.patrimonio;

import java.util.Locale;

/** Tipos de investimento, como aparecem na tela e no bot. */
public enum TipoInvestimento {
    RENDA_FIXA("Renda fixa"),
    TESOURO("Tesouro Direto"),
    FUNDO("Fundos"),
    ACOES("Ações e ETFs"),
    PREVIDENCIA("Previdência"),
    CRIPTO("Cripto"),
    CONTA_REMUNERADA("Conta remunerada"),
    OUTRO("Outros");

    private final String rotulo;

    TipoInvestimento(String rotulo) {
        this.rotulo = rotulo;
    }

    public String rotulo() {
        return rotulo;
    }

    /** Tipo e subtipo da Pluggy → tipo do cofrinho. */
    static TipoInvestimento daPluggy(String tipo, String subtipo) {
        String t = tipo == null ? "" : tipo.toUpperCase(Locale.ROOT);
        String s = subtipo == null ? "" : subtipo.toUpperCase(Locale.ROOT);
        if (s.contains("TREASURY") || s.contains("TESOURO")) {
            return TESOURO;
        }
        if (s.contains("RETIREMENT") || s.contains("PENSION") || s.contains("PGBL") || s.contains("VGBL")) {
            return PREVIDENCIA;
        }
        return switch (t) {
            case "FIXED_INCOME" -> RENDA_FIXA;
            case "MUTUAL_FUND" -> FUNDO;
            case "SECURITY" -> PREVIDENCIA;
            case "EQUITY", "ETF" -> ACOES;
            default -> OUTRO;
        };
    }
}
