package com.cofrinhofinance.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import com.cofrinhofinance.auth.VerificadorGoogle.TokenGoogleInvalidoException;

/** A conferência do token do Google, com uma chave RSA nossa no lugar das do Google. */
class TokensDoGoogleTest {

    static final String CLIENTE = "123-abc.apps.googleusercontent.com";
    static KeyPair google;
    static KeyPair outra;
    static TokensDoGoogle verificador;

    @BeforeAll
    static void chaves() throws Exception {
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
        g.initialize(2048);
        google = g.generateKeyPair();
        outra = g.generateKeyPair();
        verificador = new TokensDoGoogle(CLIENTE,
                NimbusJwtDecoder.withPublicKey((RSAPublicKey) google.getPublic()).build());
    }

    static String token(KeyPair chave, String iss, String aud, Instant expira, Object emailVerificado) {
        var enc = NimbusJwtEncoder.withKeyPair((RSAPublicKey) chave.getPublic(), (RSAPrivateKey) chave.getPrivate()).build();
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer(iss).audience(List.of(aud)).subject("1098765")
                .issuedAt(expira.minusSeconds(3600)).expiresAt(expira)
                .claims(c -> c.putAll(Map.of("email", "ana.demo@exemplo.com", "name", "Ana Demo",
                        "email_verified", emailVerificado)))
                .build();
        return enc.encode(JwtEncoderParameters.from(JwsHeader.with(SignatureAlgorithm.RS256).build(), claims)).getTokenValue();
    }

    @Test
    void tokenBomDevolveAIdentidade() {
        var id = verificador.verificar(token(google, "https://accounts.google.com", CLIENTE,
                Instant.now().plusSeconds(600), true));
        assertThat(id.sub()).isEqualTo("1098765");
        assertThat(id.email()).isEqualTo("ana.demo@exemplo.com");
        assertThat(id.nome()).isEqualTo("Ana Demo");
        assertThat(id.emailVerificado()).isTrue();
        // o Google às vezes manda "true" como texto
        assertThat(verificador.verificar(token(google, "accounts.google.com", CLIENTE,
                Instant.now().plusSeconds(600), "true")).emailVerificado()).isTrue();
        assertThat(verificador.verificar(token(google, "accounts.google.com", CLIENTE,
                Instant.now().plusSeconds(600), false)).emailVerificado()).isFalse();
    }

    @Test
    void recusaOutroAppOutroEmissorVencidoEAssinaturaFalsa() {
        Instant depois = Instant.now().plusSeconds(600);
        assertThatThrownBy(() -> verificador.verificar(token(google, "https://accounts.google.com", "outro-app", depois, true)))
                .isInstanceOf(TokenGoogleInvalidoException.class);
        assertThatThrownBy(() -> verificador.verificar(token(google, "https://evil.example.com", CLIENTE, depois, true)))
                .isInstanceOf(TokenGoogleInvalidoException.class);
        assertThatThrownBy(() -> verificador.verificar(token(google, "https://accounts.google.com", CLIENTE,
                Instant.now().minusSeconds(3600), true))).isInstanceOf(TokenGoogleInvalidoException.class);
        assertThatThrownBy(() -> verificador.verificar(token(outra, "https://accounts.google.com", CLIENTE, depois, true)))
                .isInstanceOf(TokenGoogleInvalidoException.class);
        assertThatThrownBy(() -> verificador.verificar("isso.nao.e-um-jwt")).isInstanceOf(TokenGoogleInvalidoException.class);
    }
}
