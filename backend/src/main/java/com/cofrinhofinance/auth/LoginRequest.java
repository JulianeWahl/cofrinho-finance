package com.cofrinhofinance.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank @Size(max = 255) String email,
        // limite do BCrypt: só os primeiros 72 bytes contam
        @NotBlank @Size(max = 72) String senha) {
}
