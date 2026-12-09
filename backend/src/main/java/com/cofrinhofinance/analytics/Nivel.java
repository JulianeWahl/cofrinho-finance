package com.cofrinhofinance.analytics;

/** Nível de agregação por categoria. */
public enum Nivel {
    /** Cada categoria (grupo ou subcategoria) separada. */
    CATEGORIA,
    /** Subcategorias somadas no grupo, com o detalhamento em {@code subcategorias}. */
    GRUPO
}
