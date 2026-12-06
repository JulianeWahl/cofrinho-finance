package com.cofrinhofinance.common;

/** Requisição bem formada, mas que viola uma regra de negócio (HTTP 422). */
public class BusinessException extends RuntimeException {

    public BusinessException(String message) {
        super(message);
    }
}
