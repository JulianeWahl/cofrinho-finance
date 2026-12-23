package com.cofrinhofinance.installment;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InstallmentPlanRepository extends JpaRepository<InstallmentPlan, Long> {

    @EntityGraph(attributePaths = "account")
    List<InstallmentPlan> findByAccountOwnerIdOrderByDataCompraDescIdDesc(Long ownerId);

    @EntityGraph(attributePaths = "account")
    Optional<InstallmentPlan> findByIdAndAccountOwnerId(Long id, Long ownerId);

    /** Parcelamentos de uma conta com este total de parcelas e esta data de compra (a importação procura o mesmo). */
    List<InstallmentPlan> findByAccountIdAndTotalParcelasAndDataCompra(Long accountId, Short totalParcelas,
            java.time.LocalDate dataCompra);
}
