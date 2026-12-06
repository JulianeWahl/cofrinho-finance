package com.cofrinhofinance.account;

import java.math.BigDecimal;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.owner.Owner;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "account")
public class Account {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private Owner owner;

    @Column(nullable = false, length = 60)
    private String nome;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 3)
    private Moeda moeda;

    @Column(name = "saldo_inicial", nullable = false, precision = 15, scale = 2)
    private BigDecimal saldoInicial;

    protected Account() {
    }

    public Account(Owner owner, String nome, Moeda moeda, BigDecimal saldoInicial) {
        this.owner = owner;
        this.nome = nome;
        this.moeda = moeda;
        this.saldoInicial = saldoInicial;
    }

    public Long getId() { return id; }
    public Owner getOwner() { return owner; }
    public String getNome() { return nome; }
    public Moeda getMoeda() { return moeda; }
    public BigDecimal getSaldoInicial() { return saldoInicial; }
}
