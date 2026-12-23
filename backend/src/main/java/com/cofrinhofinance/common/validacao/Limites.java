package com.cofrinhofinance.common.validacao;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Limites de entrada do Cofrinho num lugar só (tela, API, bot e banco usam os mesmos).
 * O inventário completo, com o antes e o depois, está em docs/limites.md.
 */
public final class Limites {

    /** E-mail: o máximo prático de um endereço (RFC 5321). */
    public static final int EMAIL = 254;
    /** Senha nova ou trocada. Quem já tem uma mais longa continua entrando. */
    public static final int SENHA_MINIMA = 8;
    public static final int SENHA_MAXIMA = 64;
    /** Código de confirmação por e-mail. */
    public static final int CODIGO = 6;
    /** Nomes: conta, cartão, categoria, pote, perfil. */
    public static final int NOME = 60;
    /** Descrição que aparece nas telas. */
    public static final int DESCRICAO = 140;
    /** Descrição original de uma importação (guardada, mas não exibida). */
    public static final int DESCRICAO_ORIGINAL = 500;
    /** Maior valor em dinheiro: 999.999.999,99. */
    public static final BigDecimal VALOR_MAXIMO = new BigDecimal("999999999.99");
    public static final int VALOR_DIGITOS = 9;
    /** Datas de lançamento: de 2000 até um ano à frente. */
    public static final LocalDate DATA_MINIMA = LocalDate.of(2000, 1, 1);
    public static final int ANOS_A_FRENTE = 1;
    public static final int PARCELAS_MINIMAS = 2;
    /** Só para parcelamentos novos; os antigos com mais parcelas continuam valendo. */
    public static final int PARCELAS_MAXIMAS = 48;
    /** Extrato OFX. */
    public static final long OFX_BYTES = 5L * 1024 * 1024;

    public static final String MSG_OBRIGATORIO = "Preencha este campo.";
    public static final String MSG_NOME = "Use até " + NOME + " caracteres.";
    public static final String MSG_DESCRICAO = "Use até " + DESCRICAO + " caracteres.";
    public static final String MSG_EMAIL = "Digite um e-mail válido, com até " + EMAIL + " caracteres.";
    public static final String MSG_CODIGO = "O código tem " + CODIGO + " números.";
    public static final String MSG_PARCELAS = "Escolha de " + PARCELAS_MINIMAS + " a " + PARCELAS_MAXIMAS + " parcelas.";
    public static final String MSG_DIA = "Escolha um dia de 1 a 31.";
    public static final String MSG_VALOR_ZERO = "Digite um valor maior que zero.";
    public static final String MSG_VALOR_CASAS = "Use no máximo 2 casas decimais.";
    public static final String MSG_VALOR_MAXIMO = "O valor máximo é 999.999.999,99.";
    public static final String MSG_VALOR_NEGATIVO = "O valor não pode ser negativo.";

    private Limites() {
    }

    /** Última data aceita num lançamento, a partir de hoje. */
    public static LocalDate dataMaxima(LocalDate hoje) {
        return hoje.plusYears(ANOS_A_FRENTE);
    }

    public static String msgData(LocalDate hoje) {
        return "Escolha uma data entre 2000 e " + dataMaxima(hoje).getYear() + ".";
    }

    /**
     * Corta uma descrição para caber na tela: até {@link #DESCRICAO} caracteres, com "…"
     * no fim quando cortou. Não parte um emoji ao meio.
     */
    public static String cortarDescricao(String s) {
        if (s == null || s.length() <= DESCRICAO) {
            return s;
        }
        int fim = DESCRICAO - 1;
        if (Character.isHighSurrogate(s.charAt(fim - 1))) {
            fim--;
        }
        return s.substring(0, fim).stripTrailing() + "…";
    }

    /** Corta sem reticências (para guardar o texto original até o tamanho da coluna). */
    public static String limitar(String s, int max) {
        if (s == null || s.length() <= max) {
            return s;
        }
        int fim = Character.isHighSurrogate(s.charAt(max - 1)) ? max - 1 : max;
        return s.substring(0, fim);
    }
}
