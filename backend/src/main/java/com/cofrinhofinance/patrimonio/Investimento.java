package com.cofrinhofinance.patrimonio;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import com.cofrinhofinance.common.Moeda;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Um investimento: vindo do banco (Pluggy, só leitura) ou cadastrado à mão. */
@Entity
@Table(name = "investimento")
public class Investimento {

    public enum Origem { MANUAL, PLUGGY }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id", nullable = false, updatable = false)
    private Long ownerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 10)
    private Origem origem;

    @Column(nullable = false, length = 120)
    private String nome;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TipoInvestimento tipo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 3)
    private Moeda moeda;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal valor;

    @Column(name = "valor_aplicado", precision = 15, scale = 2)
    private BigDecimal valorAplicado;

    @Column(name = "data_aplicacao")
    private LocalDate dataAplicacao;

    private LocalDate vencimento;

    @Column(length = 60)
    private String taxa;

    @Column(nullable = false)
    private boolean reserva;

    @Column(name = "connection_id", updatable = false)
    private Long connectionId;

    @Column(name = "pluggy_id", updatable = false, length = 64)
    private String pluggyId;

    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    protected Investimento() {
    }

    private Investimento(Long ownerId, Origem origem, Long connectionId, String pluggyId, Instant agora) {
        this.ownerId = ownerId;
        this.origem = origem;
        this.connectionId = connectionId;
        this.pluggyId = pluggyId;
        this.criadoEm = agora;
        this.atualizadoEm = agora;
    }

    public static Investimento manual(Long ownerId, Instant agora) {
        return new Investimento(ownerId, Origem.MANUAL, null, null, agora);
    }

    public static Investimento daPluggy(Long ownerId, Long connectionId, String pluggyId, Instant agora) {
        return new Investimento(ownerId, Origem.PLUGGY, connectionId, pluggyId, agora);
    }

    public void atualizar(String nome, TipoInvestimento tipo, Moeda moeda, BigDecimal valor, BigDecimal valorAplicado,
                          LocalDate dataAplicacao, LocalDate vencimento, String taxa, Instant agora) {
        this.nome = nome;
        this.tipo = tipo;
        this.moeda = moeda;
        this.valor = valor;
        this.valorAplicado = valorAplicado;
        this.dataAplicacao = dataAplicacao;
        this.vencimento = vencimento;
        this.taxa = taxa;
        this.atualizadoEm = agora;
    }

    public boolean isManual() {
        return origem == Origem.MANUAL;
    }

    public Long getId() { return id; }
    public Long getOwnerId() { return ownerId; }
    public Origem getOrigem() { return origem; }
    public String getNome() { return nome; }
    public TipoInvestimento getTipo() { return tipo; }
    public Moeda getMoeda() { return moeda; }
    public BigDecimal getValor() { return valor; }
    public BigDecimal getValorAplicado() { return valorAplicado; }
    public LocalDate getDataAplicacao() { return dataAplicacao; }
    public LocalDate getVencimento() { return vencimento; }
    public String getTaxa() { return taxa; }
    public boolean isReserva() { return reserva; }
    public void setReserva(boolean reserva) { this.reserva = reserva; }
    public Long getConnectionId() { return connectionId; }
    public String getPluggyId() { return pluggyId; }
    public Instant getAtualizadoEm() { return atualizadoEm; }
}
