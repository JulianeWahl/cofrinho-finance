package com.cofrinhofinance.common.validacao;

/**
 * O limpador de texto do backend, usado em todo texto que chega em JSON (ver
 * {@code TextoLimpoConfig}) e nos textos lidos de arquivos e do bot.
 *
 * Tira espaços das pontas, troca quebras de linha e tabulações por espaço e remove
 * caracteres de controle e de direção de texto (que servem para disfarçar o que se lê).
 * Não mexe em letras, acentos, emojis nem em sinais como &lt; e &gt;: a tela sempre mostra
 * o texto como texto.
 */
public final class TextoLimpo {

    private TextoLimpo() {
    }

    public static String limpar(String s) {
        if (s == null) {
            return null;
        }
        StringBuilder b = null;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            String troca = troca(c);
            if (troca != null && b == null) {
                b = new StringBuilder(s.length()).append(s, 0, i);
            }
            if (b != null) {
                b.append(troca != null ? troca : String.valueOf(c));
            }
        }
        return (b == null ? s : b.toString()).strip();
    }

    /** null = fica como está; "" = some; " " = vira espaço. */
    private static String troca(char c) {
        if (c == '\t' || c == '\n' || c == '\r' || c == ' ' || c == ' ') {
            return " ";
        }
        if (Character.isISOControl(c)) {
            return "";
        }
        // marcas de direção e isolamento (LRE, RLO, LRI...) e o BOM
        if ((c >= '‪' && c <= '‮') || (c >= '⁦' && c <= '⁩') || c == '‎' || c == '‏'
                || c == '﻿') {
            return "";
        }
        return null;
    }
}
