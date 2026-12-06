package com.cofrinhofinance.recurring;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RecurringPaymentRepository extends JpaRepository<RecurringPayment, Long> {

    @EntityGraph(attributePaths = {"account", "category"})
    List<RecurringPayment> findByAccountOwnerIdOrderByProximaCobrancaAscIdAsc(Long ownerId);

    @EntityGraph(attributePaths = {"account", "category"})
    Optional<RecurringPayment> findByIdAndAccountOwnerId(Long id, Long ownerId);

    List<RecurringPayment> findByAccountIdAndAtivoTrue(Long accountId);
}
