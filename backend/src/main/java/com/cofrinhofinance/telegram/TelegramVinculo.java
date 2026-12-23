package com.cofrinhofinance.telegram;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Código de 6 dígitos para ligar um chat do Telegram a uma conta. */
@Entity
@Table(name = "telegram_vinculo")
class TelegramVinculo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id", nullable = false, updatable = false)
    private Long ownerId;

    @Column(name = "codigo_hash", nullable = false, updatable = false, length = 64)
    private String codigoHash;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    @Column(name = "expira_em", nullable = false, updatable = false)
    private Instant expiraEm;

    @Column(name = "usado_em")
    private Instant usadoEm;

    protected TelegramVinculo() {
    }

    TelegramVinculo(Long ownerId, String codigoHash, Instant agora, Instant expiraEm) {
        this.ownerId = ownerId;
        this.codigoHash = codigoHash;
        this.criadoEm = agora;
        this.expiraEm = expiraEm;
    }

    Long getOwnerId() { return ownerId; }
    Instant getExpiraEm() { return expiraEm; }

    boolean valido(Instant agora) {
        return usadoEm == null && agora.isBefore(expiraEm);
    }

    void encerrar(Instant agora) {
        if (usadoEm == null) {
            usadoEm = agora;
        }
    }
}
