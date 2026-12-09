package com.cofrinhofinance.analytics;

import java.math.BigDecimal;

/**
 * Projeção: total de uma categoria no período, com o grupo a que pertence
 * (grupoId/grupoNome/grupoIcone null quando a própria categoria é um grupo).
 */
public record CategoryTotal(Long categoryId, String nome, String icone,
                            Long grupoId, String grupoNome, String grupoIcone,
                            BigDecimal total) {

    /** Categoria sem grupo (atalho para testes). */
    public CategoryTotal(Long categoryId, String nome, BigDecimal total) {
        this(categoryId, nome, null, null, null, null, total);
    }

    Long idDoGrupo() {
        return grupoId == null ? categoryId : grupoId;
    }

    String nomeDoGrupo() {
        return grupoId == null ? nome : grupoNome;
    }

    String iconeDoGrupo() {
        return grupoId == null ? icone : grupoIcone;
    }
}
