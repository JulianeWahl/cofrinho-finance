package com.cofrinhofinance.category;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.cofrinhofinance.common.Tipo;

public interface CategoryRepository extends JpaRepository<Category, Long> {

    List<Category> findAllByOrderByTipoAscNomeAsc();

    List<Category> findByTipoOrderByNomeAsc(Tipo tipo);

    /** Nomes podem se repetir em grupos diferentes; devolve o mais antigo. */
    Optional<Category> findFirstByNomeIgnoreCaseAndTipoOrderByIdAsc(String nome, Tipo tipo);
}
