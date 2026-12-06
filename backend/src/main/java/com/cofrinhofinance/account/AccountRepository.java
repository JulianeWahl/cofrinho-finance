package com.cofrinhofinance.account;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AccountRepository extends JpaRepository<Account, Long> {

    /** Ordenado por id: a primeira é a conta padrão do bot. */
    List<Account> findByOwnerIdOrderByIdAsc(Long ownerId);

    Optional<Account> findByIdAndOwnerId(Long id, Long ownerId);

    Optional<Account> findByOwnerIdAndNomeIgnoreCase(Long ownerId, String nome);

    boolean existsByOwnerIdAndNomeIgnoreCase(Long ownerId, String nome);
}
