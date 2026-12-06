package com.cofrinhofinance.category;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.cofrinhofinance.common.Tipo;

public interface CategoryRepository extends JpaRepository<Category, Long> {

    List<Category> findAllByOrderByTipoAscNomeAsc();

    List<Category> findByTipoOrderByNomeAsc(Tipo tipo);

    List<Category> findByParentId(Long parentId);

    boolean existsByParentId(Long parentId);

    /** Nomes podem se repetir em grupos diferentes; devolve o mais antigo. */
    Optional<Category> findFirstByNomeIgnoreCaseAndTipoOrderByIdAsc(String nome, Tipo tipo);

    /** Mesmo nome no mesmo nível (mesmo grupo, ou entre os grupos). */
    @Query("""
            select count(c) > 0 from Category c left join c.parent p
            where lower(c.nome) = lower(:nome) and c.tipo = :tipo
              and ((:parentId is null and p is null) or p.id = :parentId)
              and (:ignoreId is null or c.id <> :ignoreId)
            """)
    boolean existsNoMesmoNivel(String nome, Tipo tipo, Long parentId, Long ignoreId);

    @Query("select count(t) > 0 from Transaction t where t.category.id = :categoryId")
    boolean usadaEmTransacoes(Long categoryId);

    @Query("select count(r) > 0 from RecurringPayment r where r.category.id = :categoryId")
    boolean usadaEmAssinaturas(Long categoryId);
}
