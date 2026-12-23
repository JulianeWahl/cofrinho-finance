package com.cofrinhofinance.common;

/** Logado, mas sem permissão para isso (HTTP 403). Ex.: convites, que são só de admin. */
public class ForbiddenException extends RuntimeException {

    public ForbiddenException(String message) {
        super(message);
    }
}
