package com.cofrinhofinance.admin;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A lista de pessoas do Admin: só identificação e uso. Nenhum dado financeiro. */
@Service
public class ListaDeUsuarios {

    public enum Status { ATIVO, PENDENTE, DESATIVADO }

    public record Usuario(Long id, String nome, String email, int avatar, String papel, Instant cadastroEm,
                          LocalDate ultimoAcesso, String metodo, boolean google, Status status) {
    }

    private final JdbcTemplate jdbc;

    ListaDeUsuarios(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public List<Usuario> todos() {
        return jdbc.query("""
                SELECT o.id, o.nome, o.email, o.avatar, o.papel, o.criado_em, o.google_sub IS NOT NULL AS google,
                       o.email_confirmado_em IS NOT NULL AS confirmado, o.desativado_em IS NOT NULL AS desativado,
                       (SELECT max(a.dia) FROM acesso_diario a WHERE a.owner_id = o.id) AS ultimo,
                       (SELECT e.detalhe FROM evento e WHERE e.owner_id = o.id AND e.tipo = 'CADASTRO') AS metodo
                FROM owner o ORDER BY o.criado_em DESC, o.id DESC LIMIT 1000""",
                (rs, i) -> {
                    java.sql.Date ultimo = rs.getDate("ultimo");
                    Status st = rs.getBoolean("desativado") ? Status.DESATIVADO
                            : rs.getBoolean("confirmado") ? Status.ATIVO : Status.PENDENTE;
                    String metodo = rs.getString("metodo");
                    return new Usuario(rs.getLong("id"), rs.getString("nome"), rs.getString("email"), rs.getInt("avatar"),
                            rs.getString("papel"), rs.getTimestamp("criado_em").toInstant(),
                            ultimo == null ? null : ultimo.toLocalDate(),
                            metodo == null ? (rs.getBoolean("google") ? "GOOGLE" : "EMAIL") : metodo,
                            rs.getBoolean("google"), st);
                });
    }
}
