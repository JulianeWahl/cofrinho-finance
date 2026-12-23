package com.cofrinhofinance.category;

import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.common.Tipo;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Nova categoria. Com {@code parentId} vira subcategoria daquele grupo (e herda o
 * tipo); sem ele é um grupo e {@code tipo} é obrigatório.
 */
public record CategoryRequest(
        @NotBlank(message = Limites.MSG_OBRIGATORIO) @Size(max = Limites.NOME, message = Limites.MSG_NOME) String nome,
        Tipo tipo,
        Long parentId,
        @Size(max = 16) String icone,
        @Size(max = 16) String cor) {
}
