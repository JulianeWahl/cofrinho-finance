package com.cofrinhofinance.auth;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Um login. O JWT leva o identificador; aqui fica só o hash dele. */
@Entity
@Table(name = "sessao")
class Sessao {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id", nullable = false, updatable = false)
    private Long ownerId;

    @Column(name = "token_hash", nullable = false, updatable = false, length = 64)
    private String tokenHash;

    @Column(length = 200, updatable = false)
    private String aparelho;

    @Column(name = "criada_em", nullable = false, updatable = false)
    private Instant criadaEm;

    @Column(name = "ultimo_uso_em", nullable = false)
    private Instant ultimoUsoEm;

    @Column(name = "expira_em", nullable = false, updatable = false)
    private Instant expiraEm;

    @Column(name = "revogada_em")
    private Instant revogadaEm;

    /** Quando a pessoa provou quem é (login ou senha de novo). */
    @Column(name = "confirmada_em", nullable = false)
    private Instant confirmadaEm;

    protected Sessao() {
    }

    Sessao(Long ownerId, String tokenHash, String aparelho, Instant agora, Instant expiraEm) {
        this.ownerId = ownerId;
        this.tokenHash = tokenHash;
        this.aparelho = aparelho;
        this.criadaEm = agora;
        this.ultimoUsoEm = agora;
        this.expiraEm = expiraEm;
        this.confirmadaEm = agora;
    }

    Instant getConfirmadaEm() { return confirmadaEm; }

    void confirmar(Instant agora) {
        confirmadaEm = agora;
    }

    Long getId() { return id; }
    Long getOwnerId() { return ownerId; }
    Instant getUltimoUsoEm() { return ultimoUsoEm; }

    boolean ativa(Instant agora) {
        return revogadaEm == null && agora.isBefore(expiraEm);
    }

    void usada(Instant agora) {
        ultimoUsoEm = agora;
    }

    void revogar(Instant agora) {
        if (revogadaEm == null) {
            revogadaEm = agora;
        }
    }
}
