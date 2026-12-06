package com.cofrinhofinance.common;

/** Recurso inexistente — ou que não pertence ao owner atual (não revelamos a diferença). */
public class NotFoundException extends RuntimeException {

    public NotFoundException(String message) {
        super(message);
    }
}
