package com.cofrinhofinance.patrimonio;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface InvestimentoRepository extends JpaRepository<Investimento, Long> {

    @Query("select i from Investimento i where i.ownerId = :ownerId order by i.valor desc, i.id asc")
    List<Investimento> doDono(Long ownerId);

    Optional<Investimento> findByIdAndOwnerId(Long id, Long ownerId);

    List<Investimento> findByConnectionId(Long connectionId);

    /** Vencimentos de hoje em diante, do mais próximo ao mais distante. */
    @Query("""
            select i from Investimento i
            where i.ownerId = :ownerId and i.vencimento is not null and i.vencimento >= :desde
            order by i.vencimento asc, i.id asc
            """)
    List<Investimento> vencendo(Long ownerId, LocalDate desde);
}
