package com.cofrinhofinance.openfinance;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import com.cofrinhofinance.owner.Owner;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

/** Um login num banco feito pelo widget da Pluggy (um "item" para a Pluggy). */
@Entity
@Table(name = "bank_connection")
public class BankConnection {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private Owner owner;

    @Column(name = "item_id", nullable = false, unique = true)
    private String itemId;

    @Column(nullable = false)
    private String banco;

    @Column(nullable = false)
    private String status;

    private String erro;

    @Column(name = "ultima_sync")
    private Instant ultimaSync;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    @OneToMany(mappedBy = "connection", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("tipo asc, nome asc")
    private List<BankConnectionAccount> contas = new ArrayList<>();

    protected BankConnection() {
    }

    public BankConnection(Owner owner, String itemId, String banco, String status) {
        this.owner = owner;
        this.itemId = itemId;
        this.banco = banco;
        this.status = status;
        this.criadoEm = Instant.now();
    }

    public void atualizarStatus(String banco, String status, String erro) {
        this.banco = banco;
        this.status = status;
        this.erro = erro == null || erro.length() <= 500 ? erro : erro.substring(0, 500);
    }

    public void sincronizado(Instant quando) {
        this.ultimaSync = quando;
    }

    public Long getId() { return id; }
    public Owner getOwner() { return owner; }
    public String getItemId() { return itemId; }
    public String getBanco() { return banco; }
    public String getStatus() { return status; }
    public String getErro() { return erro; }
    public Instant getUltimaSync() { return ultimaSync; }
    public List<BankConnectionAccount> getContas() { return contas; }
}
