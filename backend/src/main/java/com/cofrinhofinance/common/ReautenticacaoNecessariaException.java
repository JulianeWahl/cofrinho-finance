package com.cofrinhofinance.common;

/** Ação sensível sem login recente: a tela pede a senha (ou o Google) de novo e repete. */
public class ReautenticacaoNecessariaException extends RuntimeException {

    public ReautenticacaoNecessariaException() {
        super("Para continuar, confirme que é você digitando a sua senha de novo.");
    }
}
