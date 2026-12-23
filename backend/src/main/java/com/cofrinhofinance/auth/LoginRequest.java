package com.cofrinhofinance.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import com.cofrinhofinance.config.TextoLimpoConfig.TextoCru;

import tools.jackson.databind.annotation.JsonDeserialize;

public record LoginRequest(
        @NotBlank @Size(max = 255) String email,
        // limite do BCrypt: só os primeiros 72 bytes contam. Senhas antigas acima de 64
        // (o limite das novas) continuam entrando; a senha não passa pelo limpador de texto.
        @NotBlank @Size(max = 72) @JsonDeserialize(using = TextoCru.class) String senha) {
}
