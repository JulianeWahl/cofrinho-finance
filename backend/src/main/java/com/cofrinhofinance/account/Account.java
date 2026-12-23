package com.cofrinhofinance.account;

import java.math.BigDecimal;
import java.util.concurrent.ThreadLocalRandom;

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

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private TipoConta tipo = TipoConta.CORRENTE;

    @Column(length = 60)
    private String instituicao;

    /** Conta no banco segundo o OFX (BANKID:ACCTID): reimportar cai aqui, seja qual for o nome do banco. */
    @Column(name = "ofx_chave", length = 80)
    private String ofxChave;

    /** Só cartão: limite total. */
    @Column(precision = 15, scale = 2)
    private BigDecimal limite;

    /** Só cartão: dia em que a fatura fecha. */
    @Column(name = "dia_fechamento")
    private Short diaFechamento;

    /** Só cartão: dia em que a fatura vence. */
    @Column(name = "dia_vencimento")
    private Short diaVencimento;

    /** Entra na reserva de emergência (tela Patrimônio). */
    @Column(nullable = false)
    private boolean reserva;

    /**
     * Um dos 10 gatinhos dos avatares (1 a {@link Owner#AVATARES}), o ícone da conta.
     * Nasce sorteado; o AccountService troca por um livre (diferente do avatar e das outras contas).
     */
    @Column(nullable = false)
    private short gatinho = (short) ThreadLocalRandom.current().nextInt(1, Owner.AVATARES + 1);

    protected Account() {
    }

    /** Conta corrente comum. */
    public Account(Owner owner, String nome, Moeda moeda, BigDecimal saldoInicial) {
        this(owner, nome, moeda, saldoInicial, TipoConta.CORRENTE, null);
    }

    /** Conta que não é cartão (corrente, poupança, carteira). */
    public Account(Owner owner, String nome, Moeda moeda, BigDecimal saldoInicial, TipoConta tipo, String instituicao) {
        if (tipo == TipoConta.CARTAO) {
            throw new IllegalArgumentException("Use Account.cartao(...) para cartões");
        }
        this.owner = owner;
        this.nome = nome;
        this.moeda = moeda;
        this.saldoInicial = saldoInicial;
        this.tipo = tipo;
        this.instituicao = instituicao;
    }

    /** Cartão de crédito. O saldo inicial é a dívida já existente (negativo ou zero). */
    public static Account cartao(Owner owner, String nome, Moeda moeda, BigDecimal saldoInicial, String instituicao,
                                 BigDecimal limite, short diaFechamento, short diaVencimento) {
        Account a = new Account(owner, nome, moeda, saldoInicial, TipoConta.CORRENTE, instituicao);
        a.tipo = TipoConta.CARTAO;
        a.limite = limite;
        a.diaFechamento = diaFechamento;
        a.diaVencimento = diaVencimento;
        return a;
    }

    public Long getId() { return id; }
    public Owner getOwner() { return owner; }
    public String getNome() { return nome; }
    public Moeda getMoeda() { return moeda; }
    public BigDecimal getSaldoInicial() { return saldoInicial; }
    public TipoConta getTipo() { return tipo; }
    public String getInstituicao() { return instituicao; }
    public String getOfxChave() { return ofxChave; }
    public void setOfxChave(String ofxChave) { this.ofxChave = ofxChave; }
    public BigDecimal getLimite() { return limite; }
    public Short getDiaFechamento() { return diaFechamento; }
    public Short getDiaVencimento() { return diaVencimento; }
    public boolean isReserva() { return reserva; }
    public int getGatinho() { return gatinho; }

    public void setGatinho(int gatinho) {
        if (gatinho < 1 || gatinho > Owner.AVATARES) {
            throw new IllegalArgumentException("gatinho fora de 1.." + Owner.AVATARES);
        }
        this.gatinho = (short) gatinho;
    }
    public void setReserva(boolean reserva) { this.reserva = reserva; }

    /** Muda os dados editáveis. Moeda e tipo ficam fixos (mudariam o sentido do histórico). */
    public void atualizar(String nome, BigDecimal saldoInicial, String instituicao, BigDecimal limite,
                          Short diaFechamento, Short diaVencimento) {
        this.nome = nome;
        this.saldoInicial = saldoInicial;
        this.instituicao = instituicao;
        if (isCartao()) {
            this.limite = limite;
            this.diaFechamento = diaFechamento;
            this.diaVencimento = diaVencimento;
        }
    }

    public boolean isCartao() {
        return tipo == TipoConta.CARTAO;
    }
}
