package com.cofrinhofinance.pote;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;

import com.cofrinhofinance.common.Moeda;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Um objetivo: quanto quer juntar, em que moeda e até quando. */
@Entity
@Table(name = "pote")
public class Pote {

    public enum Tipo { COMUM, RESERVA }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id", nullable = false, updatable = false)
    private Long ownerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 10)
    private Tipo tipo;

    @Column(nullable = false, length = 60)
    private String nome;

    @Column(nullable = false, length = 30)
    private String icone;

    @Column(length = 20)
    private String cor;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 3)
    private Moeda moeda;

    @Column(precision = 15, scale = 2)
    private BigDecimal meta;

    private LocalDate prazo;

    @Column(name = "concluido_em")
    private Instant concluidoEm;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    protected Pote() {
    }

    public Pote(Long ownerId, Tipo tipo, Instant agora) {
        this.ownerId = ownerId;
        this.tipo = tipo;
        this.criadoEm = agora;
    }

    public void atualizar(String nome, String icone, String cor, Moeda moeda, BigDecimal meta, YearMonth prazo) {
        this.nome = nome;
        this.icone = icone;
        this.cor = cor;
        this.moeda = moeda;
        this.meta = meta;
        this.prazo = prazo == null ? null : prazo.atDay(1);
    }

    public boolean isReserva() {
        return tipo == Tipo.RESERVA;
    }

    /** Marca (ou desmarca) que chegou na meta. Devolve true só quando acabou de chegar. */
    boolean concluir(boolean chegou, Instant agora) {
        if (chegou && concluidoEm == null) {
            concluidoEm = agora;
            return true;
        }
        if (!chegou) {
            concluidoEm = null;
        }
        return false;
    }

    public Long getId() { return id; }
    public Long getOwnerId() { return ownerId; }
    public Tipo getTipo() { return tipo; }
    public String getNome() { return nome; }
    public String getIcone() { return icone; }
    public String getCor() { return cor; }
    public Moeda getMoeda() { return moeda; }
    public BigDecimal getMeta() { return meta; }
    public YearMonth getPrazo() { return prazo == null ? null : YearMonth.from(prazo); }
    public Instant getConcluidoEm() { return concluidoEm; }
}
