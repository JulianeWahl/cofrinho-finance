package com.cofrinhofinance.auth;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.owner.CurrentOwner;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

/** O admin prova de novo quem é (senha ou Google) para liberar as ações sensíveis por 15 minutos. */
@RestController
@RequestMapping("/api/admin")
class ReconfirmarController {

    private final AuthService service;
    private final CurrentOwner currentOwner;

    ReconfirmarController(AuthService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    record ReconfirmarRequest(@Size(max = 128) String senha, @Size(max = 4096) String credencial) {
    }

    @PostMapping("/reconfirmar")
    ResponseEntity<Void> reconfirmar(@Valid @RequestBody ReconfirmarRequest req, @AuthenticationPrincipal Jwt jwt) {
        service.reconfirmar(currentOwner.id(), jwt.getClaimAsString(TokenService.SESSAO), req.senha(), req.credencial());
        return ResponseEntity.noContent().build();
    }
}
