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

    Optional<Account> findByOwnerIdAndOfxChave(Long ownerId, String ofxChave);

    /** Apaga direto no banco: o ON DELETE CASCADE leva lançamentos, parcelamentos e assinaturas. */
    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true, clearAutomatically = true)
    @org.springframework.data.jpa.repository.Query("delete from Account a where a.id = :id")
    int apagar(Long id);

    /** Apaga todas as contas do owner. O banco apaga junto lançamentos, parcelamentos e assinaturas (ON DELETE CASCADE). */
    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true, clearAutomatically = true)
    @org.springframework.data.jpa.repository.Query("delete from Account a where a.owner.id = :ownerId")
    int apagarTodasDoOwner(Long ownerId);
}
