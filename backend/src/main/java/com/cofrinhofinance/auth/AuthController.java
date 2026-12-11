package com.cofrinhofinance.auth;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.owner.CurrentOwner;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/auth")
class AuthController {

    private final AuthService service;
    private final CurrentOwner currentOwner;

    AuthController(AuthService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    /** Público. Retorna o JWT a ser enviado em "Authorization: Bearer ...". */
    @PostMapping("/login")
    LoginResponse login(@Valid @RequestBody LoginRequest req) {
        return service.login(req);
    }

    /** Usuário do token atual (útil para o frontend validar a sessão ao abrir). */
    @GetMapping("/me")
    OwnerResponse me() {
        return service.me(currentOwner.id());
    }

    record PerfilRequest(@jakarta.validation.constraints.NotBlank
                         @jakarta.validation.constraints.Size(max = 100) String nome) {
    }

    /** Muda o nome exibido. O e-mail e a senha vêm do .env (ADMIN_EMAIL / ADMIN_PASSWORD). */
    @org.springframework.web.bind.annotation.PatchMapping("/me")
    OwnerResponse rename(@Valid @RequestBody PerfilRequest req) {
        return service.rename(currentOwner.id(), req.nome());
    }
}
