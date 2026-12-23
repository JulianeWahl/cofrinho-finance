package com.cofrinhofinance.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

/** Códigos e tokens aleatórios (SecureRandom) e o SHA-256 que vai para o banco no lugar deles. */
final class Segredos {

    private static final SecureRandom RANDOM = new SecureRandom();

    private Segredos() {
    }

    /** 6 dígitos, com zeros à esquerda ("004213"). */
    static String codigo() {
        return "%06d".formatted(RANDOM.nextInt(1_000_000));
    }

    /** 256 bits em Base64 URL-safe, para sessões e links de convite. */
    static String token() {
        byte[] b = new byte[32];
        RANDOM.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    static String sha256(String valor) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(valor.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(h);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
