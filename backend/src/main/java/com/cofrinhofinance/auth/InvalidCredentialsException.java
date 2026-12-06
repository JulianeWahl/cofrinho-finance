package com.cofrinhofinance.auth;

/** E-mail ou senha incorretos (HTTP 401). Mensagem única para não revelar qual dos dois. */
public class InvalidCredentialsException extends RuntimeException {

    InvalidCredentialsException() {
        super("E-mail ou senha inválidos.");
    }
}
