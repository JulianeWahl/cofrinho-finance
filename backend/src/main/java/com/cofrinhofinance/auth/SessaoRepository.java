package com.cofrinhofinance.auth;

import java.time.Instant;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface SessaoRepository extends JpaRepository<Sessao, Long> {

    Optional<Sessao> findByTokenHash(String tokenHash);

    /** Revoga as sessões ativas do usuário, menos a indicada (null = todas). */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update Sessao s set s.revogadaEm = :agora
            where s.ownerId = :ownerId and s.revogadaEm is null and (:exceto is null or s.id <> :exceto)""")
    int revogarDoUsuario(@Param("ownerId") Long ownerId, @Param("exceto") Long exceto, @Param("agora") Instant agora);

    @Modifying
    @Query("delete from Sessao s where s.expiraEm < :limite or s.revogadaEm < :limite")
    int apagarAntigas(@Param("limite") Instant limite);
}
