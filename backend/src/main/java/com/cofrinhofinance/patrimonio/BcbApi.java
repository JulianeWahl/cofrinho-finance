package com.cofrinhofinance.patrimonio;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Séries do Sistema Gerenciador de Séries Temporais (SGS) do Banco Central.
 * API pública e sem chave. Interface para os testes não dependerem da internet.
 */
public interface BcbApi {

    /** Valores da série entre as datas (inclusive). Erro de rede ou resposta estranha: exceção. */
    List<Ponto> serie(Serie serie, LocalDate de, LocalDate ate);

    record Ponto(LocalDate data, BigDecimal valor) {
    }

    /**
     * @param codigo código no SGS
     * @param mensal true quando cada ponto é um mês (a data é o dia 1)
     */
    enum Serie {
        /** CDI acumulado no mês, em % ao mês. */
        CDI(4391, true),
        /** IPCA, variação no mês, em %. */
        IPCA(433, true),
        /** Euro, PTAX de venda, em reais por euro (dias úteis). */
        EUR(21619, false),
        /** Dólar, PTAX de venda, em reais por dólar (dias úteis). */
        USD(1, false);

        private final int codigo;
        private final boolean mensal;

        Serie(int codigo, boolean mensal) {
            this.codigo = codigo;
            this.mensal = mensal;
        }

        public int codigo() {
            return codigo;
        }

        public boolean mensal() {
            return mensal;
        }

        /** A série de câmbio da moeda (reais por unidade); real não tem. */
        public static java.util.Optional<Serie> cambio(com.cofrinhofinance.common.Moeda moeda) {
            return switch (moeda) {
                case BRL -> java.util.Optional.empty();
                case EUR -> java.util.Optional.of(EUR);
                case USD -> java.util.Optional.of(USD);
            };
        }
    }
}
