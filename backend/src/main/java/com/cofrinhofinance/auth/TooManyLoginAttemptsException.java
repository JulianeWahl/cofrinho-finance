package com.cofrinhofinance.auth;

import java.time.Duration;

/** Login bloqueado temporariamente por excesso de falhas (HTTP 429). */
public class TooManyLoginAttemptsException extends RuntimeException {

    private final Duration retryAfter;

    TooManyLoginAttemptsException(Duration retryAfter) {
        super("Muitas tentativas de login. Tente novamente mais tarde.");
        this.retryAfter = retryAfter;
    }

    public Duration getRetryAfter() {
        return retryAfter;
    }
}
