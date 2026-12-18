package com.cofrinhofinance.openfinance;

import java.math.BigDecimal;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.owner.Dono;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** Uma conta (ou cartão) de uma conexão bancária, e a conta do cofrinho ligada a ela. */
@Entity
@Table(name = "bank_connection_account")
public class BankConnectionAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "connection_id", nullable = false)
    private BankConnection connection;

    /** Dono (vem da conexão e nunca muda). */
    @Column(name = "owner_id", nullable = false, updatable = false)
    private Long ownerId;

    @Column(name = "pluggy_account_id", nullable = false, unique = true)
    private String pluggyAccountId;

    @Column(nullable = false)
    private String nome;

    private String numero;

    /** BANK (conta) ou CREDIT (cartão), como a Pluggy chama. */
    @Column(nullable = false)
    private String tipo;

    private String moeda;

    @Column(precision = 15, scale = 2)
    private BigDecimal saldo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    private Account account;

    protected BankConnectionAccount() {
    }

    public BankConnectionAccount(BankConnection connection, String pluggyAccountId) {
        this.connection = connection;
        this.ownerId = Dono.id(connection.getOwner());
        this.pluggyAccountId = pluggyAccountId;
    }

    public void atualizar(String nome, String numero, String tipo, String moeda, BigDecimal saldo) {
        this.nome = nome;
        this.numero = numero;
        this.tipo = tipo;
        this.moeda = moeda;
        this.saldo = saldo;
    }

    public void ligar(Account account) {
        if (account != null) {
            Dono.manter(ownerId, Dono.id(account.getOwner()));
        }
        this.account = account;
    }

    public boolean isCartao() {
        return "CREDIT".equals(tipo);
    }

    public Long getId() { return id; }
    public BankConnection getConnection() { return connection; }
    public String getPluggyAccountId() { return pluggyAccountId; }
    public String getNome() { return nome; }
    public String getNumero() { return numero; }
    public String getTipo() { return tipo; }
    public String getMoeda() { return moeda; }
    public BigDecimal getSaldo() { return saldo; }
    public Account getAccount() { return account; }
}
