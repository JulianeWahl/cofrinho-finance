package com.cofrinhofinance.installment;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import com.cofrinhofinance.account.Account;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

/**
 * Compra parcelada. Cada parcela é uma transação própria, na data em que cai,
 * ligada a este plano (Transaction.installmentPlan + parcelaNumero).
 */
@Entity
@Table(name = "installment_plan")
public class InstallmentPlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false)
    private Account account;

    @Column(nullable = false)
    private String descricao;

    @Column(name = "valor_total", nullable = false, precision = 15, scale = 2)
    private BigDecimal valorTotal;

    @Column(name = "total_parcelas", nullable = false)
    private Short totalParcelas;

    @Column(name = "data_compra", nullable = false)
    private LocalDate dataCompra;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    protected InstallmentPlan() {
    }

    public InstallmentPlan(Account account, String descricao, BigDecimal valorTotal, short totalParcelas,
                           LocalDate dataCompra) {
        this.account = account;
        this.descricao = descricao;
        this.valorTotal = valorTotal;
        this.totalParcelas = totalParcelas;
        this.dataCompra = dataCompra;
    }

    @PrePersist
    void prePersist() {
        if (criadoEm == null) {
            criadoEm = Instant.now();
        }
    }

    public Long getId() { return id; }
    public Account getAccount() { return account; }
    public String getDescricao() { return descricao; }
    public BigDecimal getValorTotal() { return valorTotal; }
    public Short getTotalParcelas() { return totalParcelas; }
    public LocalDate getDataCompra() { return dataCompra; }
    public Instant getCriadoEm() { return criadoEm; }
}
