package com.cofrinhofinance.auth;

/** Confere o token de identidade que o botão "Entrar com Google" devolve. */
interface VerificadorGoogle {

    /** @throws TokenGoogleInvalidoException se o token não vale (assinatura, emissor, destinatário, prazo) */
    IdentidadeGoogle verificar(String credencial);

    class TokenGoogleInvalidoException extends RuntimeException {
        TokenGoogleInvalidoException(String motivo, Throwable causa) {
            super(motivo, causa);
        }
    }
}
