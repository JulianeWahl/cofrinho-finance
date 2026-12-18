package com.cofrinhofinance.pote;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Guardar (valor positivo) ou retirar (negativo) dinheiro de um pote. */
@Entity
@Table(name = "pote_movimento")
public class PoteMovimento {

    public enum Origem { APP, TELEGRAM }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "pote_id", nullable = false, updatable = false)
    private Long poteId;

    @Column(name = "owner_id", nullable = false, updatable = false)
    private Long ownerId;

    @Column(nullable = false, updatable = false, precision = 15, scale = 2)
    private BigDecimal valor;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 10)
    private Origem origem;

    @Column(length = 120, updatable = false)
    private String descricao;

    @Column(nullable = false, updatable = false)
    private LocalDate data;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    protected PoteMovimento() {
    }

    PoteMovimento(Pote pote, BigDecimal valor, Origem origem, String descricao, LocalDate data, Instant agora) {
        this.poteId = pote.getId();
        this.ownerId = pote.getOwnerId();
        this.valor = valor;
        this.origem = origem;
        this.descricao = descricao;
        this.data = data;
        this.criadoEm = agora;
    }

    public Long getId() { return id; }
    public Long getPoteId() { return poteId; }
    public Long getOwnerId() { return ownerId; }
    public BigDecimal getValor() { return valor; }
    public Origem getOrigem() { return origem; }
    public String getDescricao() { return descricao; }
    public LocalDate getData() { return data; }
    public Instant getCriadoEm() { return criadoEm; }
}
