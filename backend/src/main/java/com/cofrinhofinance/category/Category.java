package com.cofrinhofinance.category;

import com.cofrinhofinance.common.Tipo;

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
 * Categoria em dois níveis: grupo (sem parent) ou subcategoria de um grupo.
 * Transações podem usar qualquer um dos dois.
 */
@Entity
@Table(name = "category")
public class Category {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Dono; null só nas linhas do MODELO, copiado para cada usuário novo. */
    @Column(name = "owner_id", updatable = false)
    private Long ownerId;

    @Column(nullable = false, length = 60)
    private String nome;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 7)
    private Tipo tipo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private Category parent;

    /** Chave do ícone (ver {@link IconeCatalogo}); null usa o ícone padrão. */
    @Column(length = 16)
    private String icone;

    /** Cor do tile do ícone (ver {@link IconeCatalogo#CORES}); null usa a cor padrão do ícone. */
    @Column(length = 16)
    private String cor;

    protected Category() {
    }

    public Category(String nome, Tipo tipo) {
        this.nome = nome;
        this.tipo = tipo;
    }

    /** Grupo (parent == null) ou subcategoria de {@code parent} (herda o tipo e o dono do grupo). */
    public Category(Long ownerId, String nome, Tipo tipo, Category parent, String icone, String cor) {
        if (parent != null && parent.getParent() != null) {
            throw new IllegalArgumentException("Categorias têm no máximo dois níveis");
        }
        if (parent != null && !java.util.Objects.equals(parent.getOwnerId(), ownerId)) {
            throw new IllegalArgumentException("A subcategoria precisa ser do mesmo dono do grupo");
        }
        this.ownerId = ownerId;
        this.nome = nome;
        this.tipo = parent == null ? tipo : parent.getTipo();
        this.parent = parent;
        this.icone = icone;
        this.cor = cor;
    }

    public void renomear(String nome) {
        this.nome = nome;
    }

    public void setIcone(String icone) {
        this.icone = icone;
    }

    public void setCor(String cor) {
        this.cor = cor;
    }

    public Long getId() { return id; }
    public Long getOwnerId() { return ownerId; }
    public String getNome() { return nome; }
    public Tipo getTipo() { return tipo; }
    public Category getParent() { return parent; }
    public String getIcone() { return icone; }
    public String getCor() { return cor; }

    /** O grupo desta categoria (ela mesma, se for um grupo). */
    public Category getGrupo() {
        return parent == null ? this : parent;
    }
}
