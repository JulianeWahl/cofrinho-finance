package com.moneyflow.category;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.moneyflow.common.NotFoundException;
import com.moneyflow.common.Tipo;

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

    @Transactional(readOnly = true)
    public Category require(Long categoryId) {
        return categories.findById(categoryId)
                .orElseThrow(() -> new NotFoundException("Categoria " + categoryId + " não encontrada."));
    }
}
