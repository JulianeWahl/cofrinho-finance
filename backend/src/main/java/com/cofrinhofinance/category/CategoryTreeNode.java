package com.cofrinhofinance.category;

import java.util.List;

import com.cofrinhofinance.common.Tipo;

/** Um grupo com as subcategorias dele. */
public record CategoryTreeNode(Long id, String nome, Tipo tipo, String icone, String cor, List<CategoryResponse> subcategorias) {

    static CategoryTreeNode of(Category grupo, List<CategoryResponse> subcategorias) {
        return new CategoryTreeNode(grupo.getId(), grupo.getNome(), grupo.getTipo(), grupo.getIcone(), grupo.getCor(), subcategorias);
    }
}
