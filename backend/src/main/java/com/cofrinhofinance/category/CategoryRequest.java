package com.cofrinhofinance.category;

import com.cofrinhofinance.common.Tipo;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Nova categoria. Com {@code parentId} vira subcategoria daquele grupo (e herda o
 * tipo); sem ele é um grupo e {@code tipo} é obrigatório.
 */
public record CategoryRequest(
        @NotBlank @Size(max = 60) String nome,
        Tipo tipo,
        Long parentId,
        @Size(max = 16) String icone,
        @Size(max = 16) String cor) {
}
