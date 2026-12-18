package com.cofrinhofinance.auth;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface CodigoEmailRepository extends JpaRepository<CodigoEmail, Long> {

    Optional<CodigoEmail> findFirstByOwnerIdAndFinalidadeOrderByCriadoEmDescIdDesc(
            Long ownerId, CodigoEmail.Finalidade finalidade);

    List<CodigoEmail> findByOwnerIdAndFinalidadeAndUsadoEmIsNull(Long ownerId, CodigoEmail.Finalidade finalidade);

    long countByOwnerIdAndFinalidadeAndCriadoEmAfter(Long ownerId, CodigoEmail.Finalidade finalidade, Instant desde);

    @Modifying
    @Query("delete from CodigoEmail c where c.expiraEm < :limite")
    int apagarAntigos(@Param("limite") Instant limite);
}
