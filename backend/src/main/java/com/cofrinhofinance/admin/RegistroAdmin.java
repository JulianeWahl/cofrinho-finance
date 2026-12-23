package com.cofrinhofinance.admin;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.owner.OwnerRepository;

/**
 * Registro das ações do admin: quem, o quê e quando. Só se acrescenta; não há rota que altere
 * ou apague uma linha. Nunca guarda dado financeiro nem senha.
 */
@Service
public class RegistroAdmin {

    /** O que o admin fez. */
    public enum Acao {
        CONVITE_CRIADO, CONVITE_REVOGADO, MODO_CADASTRO, USUARIO_DESATIVADO, USUARIO_REATIVADO, CODIGO_REENVIADO
    }

    public record Linha(Long id, String admin, String acao, String alvo, String detalhe, Instant em) {
    }

    private final JdbcTemplate jdbc;
    private final OwnerRepository owners;
    private final Clock clock;

    RegistroAdmin(JdbcTemplate jdbc, OwnerRepository owners, Clock clock) {
        this.jdbc = jdbc;
        this.owners = owners;
        this.clock = clock;
    }

    /** Grava junto com a ação (mesma transação): se a ação falha, o registro some com ela. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void registrar(Long adminId, Acao acao, Long alvoId, String alvo, String detalhe) {
        String nome = owners.findById(adminId).map(o -> o.getNome()).orElse("?");
        jdbc.update("""
                INSERT INTO acao_admin (admin_id, admin_nome, acao, alvo_id, alvo, detalhe, em)
                VALUES (?, ?, ?, ?, ?, ?, ?)""",
                adminId, Limites.limitar(nome, Limites.NOME), acao.name(), alvoId,
                alvo == null ? null : Limites.limitar(alvo, Limites.EMAIL),
                detalhe == null ? null : Limites.limitar(detalhe, 200), Timestamp.from(clock.instant()));
    }

    @Transactional(readOnly = true)
    public List<Linha> ultimas(int limite) {
        return jdbc.query("""
                SELECT id, admin_nome, acao, alvo, detalhe, em FROM acao_admin
                ORDER BY em DESC, id DESC LIMIT ?""",
                (rs, i) -> new Linha(rs.getLong("id"), rs.getString("admin_nome"), rs.getString("acao"),
                        rs.getString("alvo"), rs.getString("detalhe"), rs.getTimestamp("em").toInstant()),
                limite);
    }
}
