package com.cofrinhofinance.recurring;

import java.math.BigDecimal;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.category.Category;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** Pagamento recorrente mensal. Mapeado para o schema; ainda sem endpoints na especificação. */
@Entity
@Table(name = "recurring_payment")
public class RecurringPayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false)
    private Account account;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(nullable = false)
    private String descricao;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal valor;

    @Column(name = "dia_do_mes", nullable = false)
    private Short diaDoMes;

    @Column(nullable = false)
    private boolean ativo = true;

    protected RecurringPayment() {
    }

    public RecurringPayment(Account account, Category category, String descricao, BigDecimal valor, short diaDoMes) {
        this.account = account;
        this.category = category;
        this.descricao = descricao;
        this.valor = valor;
        this.diaDoMes = diaDoMes;
    }

    public Long getId() { return id; }
    public Account getAccount() { return account; }
    public Category getCategory() { return category; }
    public String getDescricao() { return descricao; }
    public BigDecimal getValor() { return valor; }
    public Short getDiaDoMes() { return diaDoMes; }
    public boolean isAtivo() { return ativo; }

    public void setAtivo(boolean ativo) { this.ativo = ativo; }
}
