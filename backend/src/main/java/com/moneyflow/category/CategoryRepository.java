package com.moneyflow.category;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.moneyflow.common.Tipo;

public interface CategoryRepository extends JpaRepository<Category, Long> {

    List<Category> findAllByOrderByTipoAscNomeAsc();

    List<Category> findByTipoOrderByNomeAsc(Tipo tipo);

    Optional<Category> findByNomeIgnoreCaseAndTipo(String nome, Tipo tipo);
}
