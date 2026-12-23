package com.cofrinhofinance.category;

import com.cofrinhofinance.common.validacao.Limites;
import java.net.URI;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.owner.CurrentOwner;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

/** Categorias do usuário logado (as de outra pessoa respondem 404). */
@RestController
@RequestMapping("/api/categories")
class CategoryController {

    private final CategoryService service;
    private final CurrentOwner currentOwner;

    CategoryController(CategoryService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    /** Lista plana; parentId == null indica grupo. */
    @GetMapping
    List<CategoryResponse> list(@RequestParam(required = false) Tipo tipo) {
        return service.list(currentOwner.id(), tipo);
    }

    /** Grupos com as subcategorias aninhadas. */
    @GetMapping("/tree")
    List<CategoryTreeNode> tree(@RequestParam(required = false) Tipo tipo) {
        return service.tree(currentOwner.id(), tipo);
    }

    @PostMapping
    ResponseEntity<CategoryResponse> create(@Valid @RequestBody CategoryRequest req) {
        CategoryResponse created = service.create(currentOwner.id(), req);
        return ResponseEntity.created(URI.create("/api/categories/" + created.id())).body(created);
    }

    /** {"nome": "...", "icone": "pizza", "cor": "laranja"}: campos omitidos não mudam; "" volta ao padrão. */
    @PatchMapping("/{id}")
    CategoryResponse update(@PathVariable Long id, @Valid @RequestBody CategoryPatch req) {
        return service.update(currentOwner.id(), id, req.nome(), req.icone(), req.cor());
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }

    record CategoryPatch(@Size(min = 1, max = Limites.NOME, message = Limites.MSG_NOME) String nome, @Size(max = 16) String icone,
            @Size(max = 16) String cor) {
    }
}
