package com.cofrinhofinance.openfinance;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BankConnectionRepository extends JpaRepository<BankConnection, Long> {

    @EntityGraph(attributePaths = {"contas", "contas.account"})
    List<BankConnection> findByOwnerIdOrderByCriadoEmAsc(Long ownerId);

    @EntityGraph(attributePaths = {"contas", "contas.account"})
    Optional<BankConnection> findByIdAndOwnerId(Long id, Long ownerId);

    Optional<BankConnection> findByItemId(String itemId);
}
