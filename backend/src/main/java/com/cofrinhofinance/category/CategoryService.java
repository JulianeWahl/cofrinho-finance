package com.cofrinhofinance.category;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.ConflictException;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.common.Tipo;

@Service
public class CategoryService {

    private final CategoryRepository categories;

    public CategoryService(CategoryRepository categories) {
        this.categories = categories;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> list(Tipo tipo) {
        List<Category> result = tipo == null
                ? categories.findAllByOrderByTipoAscNomeAsc()
                : categories.findByTipoOrderByNomeAsc(tipo);
        return result.stream().map(CategoryResponse::of).toList();
    }

    /** Cria categoria; o nome é único por tipo, sem diferenciar maiúsculas. */
    @Transactional
    public CategoryResponse create(String nome, Tipo tipo) {
        String n = nome == null ? "" : nome.strip().replaceAll("\\s+", " ");
        if (n.isEmpty()) {
            throw new BusinessException("Informe o nome da categoria.");
        }
        if (n.length() > 60) {
            throw new BusinessException("Nome da categoria muito longo (máximo 60 caracteres).");
        }
        categories.findFirstByNomeIgnoreCaseAndTipoOrderByIdAsc(n, tipo).ifPresent(c -> {
            throw new ConflictException("A categoria \"" + c.getNome() + "\" já existe.");
        });
        return CategoryResponse.of(categories.save(new Category(n, tipo)));
    }

    @Transactional(readOnly = true)
    public Category require(Long categoryId) {
        return categories.findById(categoryId)
                .orElseThrow(() -> new NotFoundException("Categoria " + categoryId + " não encontrada."));
    }
}
