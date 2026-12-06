package com.cofrinhofinance.category;

import com.cofrinhofinance.common.Tipo;

public record CategoryResponse(Long id, String nome, Tipo tipo) {

    static CategoryResponse of(Category c) {
        return new CategoryResponse(c.getId(), c.getNome(), c.getTipo());
    }
}
