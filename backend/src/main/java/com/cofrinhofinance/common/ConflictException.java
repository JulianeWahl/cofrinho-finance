package com.cofrinhofinance.common;

/** Conflito com dados existentes, ex.: nome duplicado (HTTP 409). */
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}
