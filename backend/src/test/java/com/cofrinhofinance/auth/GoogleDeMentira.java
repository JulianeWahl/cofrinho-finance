package com.cofrinhofinance.auth;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/**
 * "Google" sem internet: a credencial é "sub|email|verificado|nome"; "invalido" é recusada.
 * A conferência de verdade (assinatura, emissor, destinatário) é testada em TokensDoGoogleTest.
 */
class GoogleDeMentira implements VerificadorGoogle {

    static String credencial(String sub, String email, boolean verificado, String nome) {
        return sub + "|" + email + "|" + verificado + "|" + nome;
    }

    @Override
    public IdentidadeGoogle verificar(String credencial) {
        String[] p = credencial.split("\\|", -1);
        if (p.length != 4) {
            throw new TokenGoogleInvalidoException("formato", null);
        }
        return new IdentidadeGoogle(p[0], p[1], p[3], Boolean.parseBoolean(p[2]));
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class Config {
        @Bean
        @Primary
        VerificadorGoogle googleDeMentira() {
            return new GoogleDeMentira();
        }
    }
}
