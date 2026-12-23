package com.cofrinhofinance.auth;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Link de cadastro gerado por um admin. Só o hash do token fica guardado. */
@Entity
@Table(name = "convite")
class Convite {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "token_hash", nullable = false, updatable = false, length = 64)
    private String tokenHash;

    @Column(name = "criado_por", nullable = false, updatable = false)
    private Long criadoPor;

    /** Se preenchido, o convite só serve para este e-mail. */
    @Column(updatable = false)
    private String email;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    @Column(name = "expira_em", nullable = false, updatable = false)
    private Instant expiraEm;

    @Column(name = "usado_em")
    private Instant usadoEm;

    @Column(name = "usado_por")
    private Long usadoPor;

    protected Convite() {
    }

    Convite(String tokenHash, Long criadoPor, String email, Instant agora, Instant expiraEm) {
        this.tokenHash = tokenHash;
        this.criadoPor = criadoPor;
        this.email = email;
        this.criadoEm = agora;
        this.expiraEm = expiraEm;
    }

    Long getId() { return id; }
    String getEmail() { return email; }
    Instant getCriadoEm() { return criadoEm; }
    Instant getExpiraEm() { return expiraEm; }
    Instant getUsadoEm() { return usadoEm; }
    Long getUsadoPor() { return usadoPor; }

    boolean valido(Instant agora) {
        return usadoEm == null && agora.isBefore(expiraEm);
    }

    boolean serve(String emailDoCadastro) {
        return email == null || email.equalsIgnoreCase(emailDoCadastro);
    }

    void usar(Long ownerId, Instant agora) {
        usadoPor = ownerId;
        usadoEm = agora;
    }
}
