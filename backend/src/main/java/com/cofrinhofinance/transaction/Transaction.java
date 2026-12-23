package com.cofrinhofinance.transaction;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.category.Category;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.installment.InstallmentPlan;
import com.cofrinhofinance.owner.Dono;
import com.cofrinhofinance.recurring.RecurringPayment;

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
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

/**
 * Lançamento. O valor é sempre positivo; o tipo define se entra ou sai.
 *
 * Transferências e transações ocultas contam no saldo da conta, mas ficam fora
 * dos relatórios (entradas, saídas, categorias) — ver {@link #isForaDosRelatorios()}.
 */
@Entity
@Table(name = "transactions")
public class Transaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false)
    private Account account;

    /** Dono (vem da conta e nunca muda; ver {@link Dono}). */
    @Column(name = "owner_id", nullable = false, updatable = false)
    private Long ownerId;

    /** Obrigatória, exceto em transferências. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 7)
    private Tipo tipo;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal valor;

    @Column
    private String descricao;

    @Column(nullable = false)
    private LocalDate data;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    @Column(nullable = false)
    private boolean oculta;

    /** Mesmo UUID nas duas pernas de uma transferência. Só muda ao ligar dois lançamentos importados. */
    @Column(name = "transfer_id")
    private UUID transferId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "installment_plan_id")
    private InstallmentPlan installmentPlan;

    @Column(name = "parcela_numero")
    private Short parcelaNumero;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recurring_payment_id")
    private RecurringPayment recurringPayment;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 8)
    private Origem origem = Origem.MANUAL;

    /** Texto inteiro de uma importação quando {@link #descricao} foi cortada (não é exibido). */
    @Column(name = "descricao_original", length = 500)
    private String descricaoOriginal;

    /** Identificador no sistema de origem (OFX FITID, id da Pluggy...). */
    @Column(name = "id_externo", length = 120)
    private String idExterno;

    protected Transaction() {
    }

    /** Lançamento comum (categoria obrigatória). */
    public Transaction(Account account, Category category, Tipo tipo, BigDecimal valor, String descricao, LocalDate data) {
        update(account, category, tipo, valor, descricao, data);
    }

    /**
     * Uma perna de transferência: DESPESA na conta de origem, RECEITA na de
     * destino, as duas com o mesmo {@code transferId}. Categoria opcional
     * (ex.: "Pagamento de fatura").
     */
    public static Transaction transferencia(UUID transferId, Account account, Tipo tipo, BigDecimal valor,
                                            String descricao, LocalDate data, Category category) {
        Transaction t = new Transaction();
        t.transferId = Objects.requireNonNull(transferId);
        t.setAccount(account);
        t.category = category;
        t.tipo = tipo;
        t.valor = valor;
        t.descricao = descricao;
        t.data = data;
        return t;
    }

    public final void update(Account account, Category category, Tipo tipo, BigDecimal valor, String descricao, LocalDate data) {
        setAccount(account);
        this.category = Objects.requireNonNull(category, "category");
        this.tipo = tipo;
        this.valor = valor;
        this.descricao = descricao;
        this.data = data;
    }

    /** Edita uma perna de transferência (o vínculo e o tipo não mudam). */
    public void atualizarPerna(Account account, BigDecimal valor, String descricao, LocalDate data, Category category) {
        if (!isTransferencia()) {
            throw new IllegalStateException("não é transferência");
        }
        setAccount(account);
        this.valor = valor;
        this.descricao = descricao;
        this.data = data;
        this.category = category;
    }

    /** Marca como parcela {@code numero} de {@code plan}. */
    public void vincularParcela(InstallmentPlan plan, short numero) {
        this.installmentPlan = Objects.requireNonNull(plan);
        this.parcelaNumero = numero;
    }

    public void vincularAssinatura(RecurringPayment recurringPayment) {
        this.recurringPayment = recurringPayment;
    }

    public void origem(Origem origem, String idExterno) {
        this.origem = Objects.requireNonNull(origem);
        this.idExterno = idExterno;
    }

    public void setDescricaoOriginal(String descricaoOriginal) {
        this.descricaoOriginal = descricaoOriginal;
    }

    /**
     * Liga este lançamento ao outro lado da mesma transferência (ex.: o pagamento da fatura na conta
     * corrente e o pagamento recebido no cartão). Sai dos gastos e das receitas, continua no saldo.
     */
    public void ligarTransferencia(UUID transferId) {
        if (this.transferId != null) {
            throw new IllegalStateException("já é transferência");
        }
        this.transferId = Objects.requireNonNull(transferId);
        this.oculta = false;
        this.recurringPayment = null;
    }

    /** Parcela prevista que acabou de chegar no extrato: passa a ter o valor e o identificador do banco. */
    public void receberDoExtrato(Origem origem, String idExterno, BigDecimal valor, String descricaoOriginal) {
        origem(origem, idExterno);
        this.valor = Objects.requireNonNull(valor);
        if (descricaoOriginal != null) {
            this.descricaoOriginal = descricaoOriginal;
        }
    }

    public void setOculta(boolean oculta) {
        this.oculta = oculta;
    }

    public boolean isTransferencia() {
        return transferId != null;
    }

    /** Fora de entradas/saídas/categorias (mas dentro do saldo). */
    public boolean isForaDosRelatorios() {
        return oculta || isTransferencia();
    }

    @PrePersist
    void prePersist() {
        if (criadoEm == null) {
            criadoEm = Instant.now();
        }
    }

    public Long getId() { return id; }
    private void setAccount(Account account) {
        this.ownerId = Dono.manter(ownerId,
                account == null ? null : Dono.id(account.getOwner()));
        this.account = account;
    }

    public Account getAccount() { return account; }
    public Long getOwnerId() { return ownerId; }
    public Category getCategory() { return category; }
    public Tipo getTipo() { return tipo; }
    public BigDecimal getValor() { return valor; }
    public String getDescricao() { return descricao; }
    public LocalDate getData() { return data; }
    public Instant getCriadoEm() { return criadoEm; }
    public boolean isOculta() { return oculta; }
    public UUID getTransferId() { return transferId; }
    public InstallmentPlan getInstallmentPlan() { return installmentPlan; }
    public Short getParcelaNumero() { return parcelaNumero; }
    public RecurringPayment getRecurringPayment() { return recurringPayment; }
    public Origem getOrigem() { return origem; }
    public String getIdExterno() { return idExterno; }
    public String getDescricaoOriginal() { return descricaoOriginal; }
}
