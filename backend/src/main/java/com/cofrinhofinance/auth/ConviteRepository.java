package com.cofrinhofinance.auth;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

interface ConviteRepository extends JpaRepository<Convite, Long> {

    /** Com trava: dois cadastros ao mesmo tempo não usam o mesmo convite. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Convite c where c.tokenHash = :hash")
    Optional<Convite> travarPeloHash(@Param("hash") String hash);

    Optional<Convite> findByTokenHash(String hash);

    List<Convite> findAllByOrderByCriadoEmDescIdDesc();
}
