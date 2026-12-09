package com.cofrinhofinance.common;

import java.text.Normalizer;
import java.util.Locale;

/** Normalização de textos digitados pelo usuário ou vindos do banco. */
public final class Texto {

    private Texto() {
    }

    /** Sem acentos, minúsculo, espaços colapsados: "  Saúde  Mental" → "saude mental". */
    public static String normalize(String s) {
        String noAccents = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return noAccents.toLowerCase(Locale.ROOT).strip().replaceAll("\\s+", " ");
    }

    /**
     * Chave para reconhecer o "mesmo" estabelecimento em cobranças diferentes:
     * além de normalizar, remove dígitos e pontuação
     * ("TIM*TIM4799773418 RIO DE JANEIRO" → "tim tim rio de janeiro").
     */
    public static String chave(String s) {
        if (s == null) {
            return "";
        }
        return normalize(s).replaceAll("[^a-z ]", " ").replaceAll("\\s+", " ").strip();
    }
}
