package com.cofrinhofinance.category;

import com.cofrinhofinance.common.Tipo;

/** parentId == null indica um grupo. */
public record CategoryResponse(Long id, String nome, Tipo tipo, Long parentId, String icone, String cor) {

    static CategoryResponse of(Category c) {
        return new CategoryResponse(c.getId(), c.getNome(), c.getTipo(),
                c.getParent() == null ? null : c.getParent().getId(), c.getIcone(), c.getCor());
    }
}
