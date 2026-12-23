package com.cofrinhofinance.pote;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface PoteRepository extends JpaRepository<Pote, Long> {

    List<Pote> findByOwnerIdOrderByIdAsc(Long ownerId);

    Optional<Pote> findByIdAndOwnerId(Long id, Long ownerId);

    boolean existsByOwnerIdAndNomeIgnoreCase(Long ownerId, String nome);

    boolean existsByOwnerIdAndTipo(Long ownerId, Pote.Tipo tipo);

    Optional<Pote> findByOwnerIdAndTipo(Long ownerId, Pote.Tipo tipo);
}

interface PoteMovimentoRepository extends JpaRepository<PoteMovimento, Long> {

    List<PoteMovimento> findByPoteIdOrderByDataDescIdDesc(Long poteId);

    Optional<PoteMovimento> findByIdAndPoteIdAndOwnerId(Long id, Long poteId, Long ownerId);

    Optional<PoteMovimento> findFirstByOwnerIdAndOrigemOrderByIdDesc(Long ownerId, PoteMovimento.Origem origem);

    @Query("select coalesce(sum(m.valor), 0) from PoteMovimento m where m.poteId = :poteId")
    BigDecimal guardado(Long poteId);

    @Query("select m.poteId, sum(m.valor) from PoteMovimento m where m.ownerId = :ownerId group by m.poteId")
    List<Object[]> guardadoPorPote(Long ownerId);

    default Map<Long, BigDecimal> guardadoPorPoteMap(Long ownerId) {
        Map<Long, BigDecimal> m = new HashMap<>();
        guardadoPorPote(ownerId).forEach(r -> m.put((Long) r[0], (BigDecimal) r[1]));
        return m;
    }
}
