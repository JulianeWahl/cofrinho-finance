package com.cofrinhofinance.transaction;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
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

public interface TransactionRepository extends JpaRepository<Transaction, Long>, JpaSpecificationExecutor<Transaction>,
        TransactionTotalsQuery {

    /** Listagem filtrada já trazendo conta, categoria e parcelamento (evita N+1 na serialização). */
    @Override
    @EntityGraph(attributePaths = {"account", "category", "installmentPlan"})
    Page<Transaction> findAll(Specification<Transaction> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"account", "category", "installmentPlan"})
    Optional<Transaction> findByIdAndAccountOwnerId(Long id, Long ownerId);

    /** Último lançamento de uma origem (ex.: o último registrado pelo bot, para o /desfazer). */
    @EntityGraph(attributePaths = {"account", "category", "installmentPlan"})
    Optional<Transaction> findFirstByAccountOwnerIdAndOrigemOrderByIdDesc(Long ownerId, Origem origem);

    @Query("select distinct t.transferId from Transaction t where t.account.id = :accountId and t.transferId is not null")
    List<UUID> transferIdsDaConta(Long accountId);

    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from Transaction t where t.transferId in :ids")
    int apagarTransferencias(Collection<UUID> ids);

    /** As duas pernas de uma transferência. */
    @EntityGraph(attributePaths = {"account", "category", "installmentPlan"})
    List<Transaction> findByTransferId(UUID transferId);

    /** Pernas de uma transferência, só se pertencerem ao owner. */
    @EntityGraph(attributePaths = {"account", "category", "installmentPlan"})
    List<Transaction> findByTransferIdAndAccountOwnerIdOrderByTipoAsc(UUID transferId, Long ownerId);

    /** Parcelas dos planos informados. */
    @EntityGraph(attributePaths = {"category"})
    List<Transaction> findByInstallmentPlanIdInOrderByParcelaNumeroAsc(Collection<Long> planIds);

    /** Cobranças já ligadas a assinaturas. */
    List<Transaction> findByRecurringPaymentIdIn(Collection<Long> recurringPaymentIds);

    /** Lançamentos de uma conta num período (fatura do cartão), mais recentes primeiro. */
    @EntityGraph(attributePaths = {"account", "category", "installmentPlan"})
    List<Transaction> findByAccountIdAndDataBetweenOrderByDataDescIdDesc(Long accountId, LocalDate from, LocalDate to);

    /** Despesas candidatas a assinatura: dos relatórios, sem parcela e ainda sem assinatura. */
    @Query("""
            select t from Transaction t
            where t.account.owner.id = :ownerId and t.tipo = com.cofrinhofinance.common.Tipo.DESPESA
              and t.data >= :desde and t.transferId is null and t.oculta = false
              and t.installmentPlan is null and t.recurringPayment is null and t.category is not null
            order by t.data
            """)
    List<Transaction> candidatasAAssinatura(Long ownerId, LocalDate desde);

    /**
     * Σ receitas − Σ despesas de uma conta com data até {@code ate} (inclusive).
     * Com uma data bem distante, inclui lançamentos futuros (ex.: parcelas a vencer).
     */
    @Query("""
            select coalesce(sum(case when t.tipo = com.cofrinhofinance.common.Tipo.RECEITA then t.valor else -t.valor end), 0)
            from Transaction t
            where t.account.id = :accountId and t.data <= :ate
            """)
    BigDecimal netMovement(Long accountId, LocalDate ate);

    @Query("""
            select new com.cofrinhofinance.transaction.AccountMovement(t.account.id,
                   sum(case when t.tipo = com.cofrinhofinance.common.Tipo.RECEITA then t.valor else -t.valor end))
            from Transaction t
            where t.account.owner.id = :ownerId and t.data <= :ate
            group by t.account.id
            """)
    List<AccountMovement> netMovementPerAccount(Long ownerId, LocalDate ate);

    /** Movimento líquido por conta do owner até {@code ate} (contas sem transações ficam de fora). */
    default Map<Long, BigDecimal> netMovementByAccount(Long ownerId, LocalDate ate) {
        return netMovementPerAccount(ownerId, ate).stream()
                .collect(Collectors.toMap(AccountMovement::accountId, AccountMovement::net));
    }

    /** Dos identificadores informados, os que já foram importados nesta conta. */
    @Query("select t.idExterno from Transaction t where t.account.id = :accountId and t.idExterno in :ids")
    List<String> idsExternosExistentes(Long accountId, Collection<String> ids);

    /**
     * Lançamentos classificados por você (descrição, categoria, tipo), para aprender
     * a sugerir categorias na importação (os importados já confirmados também ensinam).
     */
    @Query("""
            select t.descricao, t.category.id, t.tipo from Transaction t
            where t.account.owner.id = :ownerId and t.category is not null and t.transferId is null
              and t.installmentPlan is null and t.descricao is not null and t.data >= :desde
            """)
    List<Object[]> historicoDeCategorias(Long ownerId, LocalDate desde);

    /**
     * Possível outro lado de uma transferência: em outra conta do owner, do tipo e valor dados,
     * no período, ainda não ligado a outra transferência e fora de parcelamentos.
     */
    @Query("""
            select t from Transaction t
            where t.account.owner.id = :ownerId and t.account.id <> :exceto and t.tipo = :tipo and t.valor = :valor
              and t.data between :de and :ate and t.transferId is null and t.installmentPlan is null
            order by t.data
            """)
    List<Transaction> candidatosATransferencia(Long ownerId, Long exceto, com.cofrinhofinance.common.Tipo tipo,
            BigDecimal valor, LocalDate de, LocalDate ate);

    /** Lançamentos do owner com descrição, de um tipo, fora de transferências (para aplicar uma categoria aos antigos). */
    @Query("""
            select t from Transaction t
            where t.account.owner.id = :ownerId and t.tipo = :tipo and t.transferId is null and t.descricao is not null
            """)
    List<Transaction> comDescricao(Long ownerId, com.cofrinhofinance.common.Tipo tipo);

    /** Lançamentos de um owner que vieram de um id externo começando com o prefixo, numa conta, no período. */
    @Query("""
            select t from Transaction t
            where t.account.id = :accountId and t.idExterno like concat(:prefixo, '%') and t.data between :de and :ate
            """)
    List<Transaction> importadosNoPeriodo(Long accountId, String prefixo, LocalDate de, LocalDate ate);
}
