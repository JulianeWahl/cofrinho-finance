package com.cofrinhofinance.auth;

/**
 * Senha certa, mas o e-mail ainda não foi confirmado (HTTP 403, codigo EMAIL_NAO_CONFIRMADO).
 * Só aparece depois da senha conferida, então não revela se o e-mail existe.
 */
public class EmailNaoConfirmadoException extends RuntimeException {

    EmailNaoConfirmadoException() {
        super("Falta confirmar o seu e-mail. Enviamos um código de 6 dígitos para ele.");
    }
}
