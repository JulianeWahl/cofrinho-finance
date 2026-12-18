package com.cofrinhofinance.category;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.cofrinhofinance.common.Tipo;

/** Toda consulta é de um dono; as linhas sem dono são o modelo das categorias padrão. */
public interface CategoryRepository extends JpaRepository<Category, Long> {

    List<Category> findByOwnerIdOrderByTipoAscNomeAsc(Long ownerId);

    List<Category> findByOwnerIdAndTipoOrderByNomeAsc(Long ownerId, Tipo tipo);

    Optional<Category> findByIdAndOwnerId(Long id, Long ownerId);

    List<Category> findByIdInAndOwnerId(Collection<Long> ids, Long ownerId);

    List<Category> findByParentId(Long parentId);

    boolean existsByParentId(Long parentId);

    boolean existsByOwnerId(Long ownerId);

    /** O modelo (categorias padrão), grupos antes das subcategorias. */
    @Query("select c from Category c where c.ownerId is null order by case when c.parent is null then 0 else 1 end, c.id")
    List<Category> modelo();

    /** Nomes podem se repetir em grupos diferentes; devolve o mais antigo. */
    Optional<Category> findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(Long ownerId, String nome, Tipo tipo);

    /** Mesmo nome no mesmo nível (mesmo grupo, ou entre os grupos) do mesmo dono. */
    @Query("""
            select count(c) > 0 from Category c left join c.parent p
            where c.ownerId = :ownerId and lower(c.nome) = lower(:nome) and c.tipo = :tipo
              and ((:parentId is null and p is null) or p.id = :parentId)
              and (:ignoreId is null or c.id <> :ignoreId)
            """)
    boolean existsNoMesmoNivel(Long ownerId, String nome, Tipo tipo, Long parentId, Long ignoreId);

    @Query("select count(t) > 0 from Transaction t where t.category.id = :categoryId")
    boolean usadaEmTransacoes(Long categoryId);

    @Query("select count(r) > 0 from RecurringPayment r where r.category.id = :categoryId")
    boolean usadaEmAssinaturas(Long categoryId);
}
