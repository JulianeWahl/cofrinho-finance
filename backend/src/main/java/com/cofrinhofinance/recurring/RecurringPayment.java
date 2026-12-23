package com.cofrinhofinance.recurring;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.category.Category;
import com.cofrinhofinance.owner.Dono;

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

/**
 * Pagamento recorrente / assinatura.
 *
 * diaDoMes é o dia "âncora" (ex.: 31) e proximaCobranca a data concreta da
 * próxima cobrança (ex.: 28/02). Guardar a âncora evita que, depois de um mês
 * curto, a cobrança do dia 31 fique presa no dia 28 para sempre.
 */
@Entity
@Table(name = "recurring_payment")
public class RecurringPayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false)
    private Account account;

    /** Dono (vem da conta e nunca muda; ver {@link Dono}). */
    @Column(name = "owner_id", nullable = false, updatable = false)
    private Long ownerId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(nullable = false)
    private String descricao;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal valor;

    @Column(name = "dia_do_mes", nullable = false)
    private Short diaDoMes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 7)
    private Periodicidade periodicidade = Periodicidade.MENSAL;

    @Column(name = "proxima_cobranca", nullable = false)
    private LocalDate proximaCobranca;

    /** true quando foi criada automaticamente a partir de cobranças repetidas. */
    @Column(nullable = false)
    private boolean detectada;

    @Column(nullable = false)
    private boolean ativo = true;

    /** "Não é assinatura": a detecção pula, e não conta nos totais (sempre inativa). */
    @Column(nullable = false)
    private boolean ignorada;

    protected RecurringPayment() {
    }

    public RecurringPayment(Account account, Category category, String descricao, BigDecimal valor,
                            Periodicidade periodicidade, LocalDate primeiraCobranca, boolean detectada) {
        setAccount(account);
        this.category = category;
        this.descricao = descricao;
        this.valor = valor;
        this.periodicidade = periodicidade;
        this.diaDoMes = (short) primeiraCobranca.getDayOfMonth();
        this.proximaCobranca = primeiraCobranca;
        this.detectada = detectada;
    }

    /** Edição completa; a próxima cobrança informada vira o novo dia âncora. */
    public void atualizar(Account account, Category category, String descricao, BigDecimal valor,
                          Periodicidade periodicidade, LocalDate proximaCobranca, boolean ativo) {
        setAccount(account);
        this.category = category;
        this.descricao = descricao;
        this.valor = valor;
        this.periodicidade = periodicidade;
        this.diaDoMes = (short) proximaCobranca.getDayOfMonth();
        this.proximaCobranca = proximaCobranca;
        this.ativo = ativo;
        if (ativo) {
            this.ignorada = false;
        }
    }

    /**
     * Marca (ou desmarca) como "não é assinatura". Ignorada fica inativa; ao desfazer, volta a ativa
     * e deixa de ser "detectada": o usuário confirmou, então a busca não mexe mais nela.
     */
    public void ignorar(boolean ignorar) {
        this.ignorada = ignorar;
        this.ativo = !ignorar;
        if (!ignorar) {
            this.detectada = false;
        }
    }

    /** Valor equivalente por mês (anual ÷ 12). */
    public BigDecimal valorMensal() {
        return periodicidade == Periodicidade.ANUAL
                ? valor.divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP)
                : valor;
    }

    /** Data da cobrança seguinte a {@code atual}, respeitando o dia âncora. */
    public LocalDate cobrancaSeguinte(LocalDate atual) {
        YearMonth m = YearMonth.from(atual).plusMonths(periodicidade == Periodicidade.ANUAL ? 12 : 1);
        return m.atDay(Math.min(diaDoMes, m.lengthOfMonth()));
    }

    /** Avança proximaCobranca até a primeira data depois de {@code hoje}. */
    public void avancarAte(LocalDate hoje) {
        while (!proximaCobranca.isAfter(hoje)) {
            proximaCobranca = cobrancaSeguinte(proximaCobranca);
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
    public String getDescricao() { return descricao; }
    public BigDecimal getValor() { return valor; }
    public Short getDiaDoMes() { return diaDoMes; }
    public Periodicidade getPeriodicidade() { return periodicidade; }
    public LocalDate getProximaCobranca() { return proximaCobranca; }
    public boolean isDetectada() { return detectada; }
    public boolean isAtivo() { return ativo; }
    public boolean isIgnorada() { return ignorada; }

    public void setAtivo(boolean ativo) {
        this.ativo = ativo;
        if (ativo) {
            this.ignorada = false;
        }
    }
}
