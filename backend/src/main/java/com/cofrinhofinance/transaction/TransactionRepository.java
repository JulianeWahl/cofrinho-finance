package com.cofrinhofinance.transaction;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface TransactionRepository extends JpaRepository<Transaction, Long>, JpaSpecificationExecutor<Transaction> {

    /** Listagem filtrada já trazendo conta, categoria e parcelamento (evita N+1 na serialização). */
    @Override
    @EntityGraph(attributePaths = {"account", "category", "installmentPlan"})
    Page<Transaction> findAll(Specification<Transaction> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"account", "category", "installmentPlan"})
    Optional<Transaction> findByIdAndAccountOwnerId(Long id, Long ownerId);

    /** As duas pernas de uma transferência. */
    List<Transaction> findByTransferId(UUID transferId);

    /** Σ receitas − Σ despesas de uma conta. */
    @Query("""
            select coalesce(sum(case when t.tipo = com.cofrinhofinance.common.Tipo.RECEITA then t.valor else -t.valor end), 0)
            from Transaction t
            where t.account.id = :accountId
            """)
    BigDecimal netMovement(Long accountId);

    @Query("""
            select new com.cofrinhofinance.transaction.AccountMovement(t.account.id,
                   sum(case when t.tipo = com.cofrinhofinance.common.Tipo.RECEITA then t.valor else -t.valor end))
            from Transaction t
            where t.account.owner.id = :ownerId
            group by t.account.id
            """)
    List<AccountMovement> netMovementPerAccount(Long ownerId);

    /** Movimento líquido por conta do owner (contas sem transações ficam de fora). */
    default Map<Long, BigDecimal> netMovementByAccount(Long ownerId) {
        return netMovementPerAccount(ownerId).stream()
                .collect(Collectors.toMap(AccountMovement::accountId, AccountMovement::net));
    }
}
