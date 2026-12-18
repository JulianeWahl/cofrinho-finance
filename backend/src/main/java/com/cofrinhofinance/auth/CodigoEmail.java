package com.cofrinhofinance.auth;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Código de 6 dígitos enviado por e-mail. Só o hash BCrypt fica guardado. */
@Entity
@Table(name = "codigo_email")
class CodigoEmail {

    enum Finalidade { CONFIRMAR_EMAIL, REDEFINIR_SENHA }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id", nullable = false, updatable = false)
    private Long ownerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 20)
    private Finalidade finalidade;

    @Column(name = "codigo_hash", nullable = false, updatable = false, length = 100)
    private String codigoHash;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    @Column(name = "expira_em", nullable = false, updatable = false)
    private Instant expiraEm;

    @Column(nullable = false)
    private int tentativas;

    @Column(name = "usado_em")
    private Instant usadoEm;

    protected CodigoEmail() {
    }

    CodigoEmail(Long ownerId, Finalidade finalidade, String codigoHash, Instant agora, Instant expiraEm) {
        this.ownerId = ownerId;
        this.finalidade = finalidade;
        this.codigoHash = codigoHash;
        this.criadoEm = agora;
        this.expiraEm = expiraEm;
    }

    String getCodigoHash() { return codigoHash; }
    int getTentativas() { return tentativas; }

    boolean aceitaTentativa(Instant agora, int maximo) {
        return usadoEm == null && agora.isBefore(expiraEm) && tentativas < maximo;
    }

    void tentou() {
        tentativas++;
    }

    /** Usado, ou trocado por um código mais novo: não vale mais. */
    void encerrar(Instant agora) {
        if (usadoEm == null) {
            usadoEm = agora;
        }
    }
}
