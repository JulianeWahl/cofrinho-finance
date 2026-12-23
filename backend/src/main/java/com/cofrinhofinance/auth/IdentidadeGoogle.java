package com.cofrinhofinance.auth;

/** O que interessa do token do Google, já conferido (assinatura, emissor, destinatário, validade). */
record IdentidadeGoogle(String sub, String email, String nome, boolean emailVerificado) {
}
