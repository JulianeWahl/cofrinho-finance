package com.cofrinhofinance.auth;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;

import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.validacao.Limites;

/**
 * Regra mínima de senha, conferida no servidor (o medidor de força da tela é só ajuda).
 * De 8 a 64 caracteres, no máximo 72 bytes (o BCrypt ignora o resto), e nada óbvio.
 * Vale para senhas novas e trocadas; o login aceita as antigas mais longas.
 */
final class Senhas {

    static final int MINIMO = Limites.SENHA_MINIMA;
    static final int MAXIMO = Limites.SENHA_MAXIMA;
    static final int MAXIMO_BYTES = 72;

    /** As mais usadas em vazamentos (minúsculas). A tela usa a mesma lista no medidor. */
    static final Set<String> COMUNS = Set.of(
            "12345678", "123456789", "1234567890", "12341234", "11111111", "00000000", "88888888",
            "87654321", "12121212", "11223344", "123123123", "password", "password1", "password123",
            "senha123", "senha1234", "senhasenha", "qwertyui", "qwerty123", "qwertyuiop", "asdfghjk",
            "abcd1234", "abc12345", "1q2w3e4r", "1qaz2wsx", "zaq12wsx", "iloveyou", "sunshine",
            "princess", "football", "baseball", "superman", "starwars", "whatever", "trustno1",
            "dragon123", "welcome1", "letmein1", "admin123", "administrador", "mudar123",
            "brasil123", "flamengo", "corinthians", "palmeiras", "saopaulo", "gremio123",
            "cofrinho", "cofrinho123", "dinheiro", "dinheiro123", "minhasenha", "teamo123",
            "deusefiel", "jesus123", "familia123", "amor1234", "estrela1", "computador");

    private Senhas() {
    }

    static void validar(String senha, String email) {
        if (senha == null || senha.length() < MINIMO) {
            throw new BusinessException("A senha precisa ter pelo menos " + MINIMO + " caracteres.");
        }
        if (senha.length() > MAXIMO) {
            throw new BusinessException("A senha pode ter até " + MAXIMO + " caracteres.");
        }
        if (senha.getBytes(StandardCharsets.UTF_8).length > MAXIMO_BYTES) {
            throw new BusinessException("A senha é longa demais (o máximo é " + MAXIMO_BYTES + " letras sem acento).");
        }
        String s = senha.toLowerCase(Locale.ROOT);
        String e = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        String usuario = e.contains("@") ? e.substring(0, e.indexOf('@')) : e;
        boolean obvia = COMUNS.contains(s)
                || s.chars().distinct().count() <= 2
                || s.equals(e)
                || (usuario.length() >= 4 && s.contains(usuario));
        if (obvia) {
            throw new BusinessException("Essa senha é fácil de adivinhar. Escolha outra.");
        }
    }
}
