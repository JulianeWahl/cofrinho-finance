package com.cofrinhofinance.auth;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.auth.ConviteService.ConviteCriado;
import com.cofrinhofinance.auth.ConviteService.ConvitePublico;
import com.cofrinhofinance.auth.ConviteService.ConviteResumo;
import com.cofrinhofinance.owner.CurrentOwner;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

@RestController
class ConviteController {

    private final ConviteService service;
    private final CurrentOwner currentOwner;

    private final LoginRecente loginRecente;

    ConviteController(ConviteService service, CurrentOwner currentOwner, LoginRecente loginRecente) {
        this.service = service;
        this.currentOwner = currentOwner;
        this.loginRecente = loginRecente;
    }

    /** Público: a tela de cadastro confere o link antes de mostrar o formulário. */
    @GetMapping("/api/convites/{token}")
    ConvitePublico consultar(@PathVariable String token) {
        return service.consultar(token);
    }

    record CriarRequest(@Email(message = com.cofrinhofinance.common.validacao.Limites.MSG_EMAIL) @Size(max = com.cofrinhofinance.common.validacao.Limites.EMAIL, message = com.cofrinhofinance.common.validacao.Limites.MSG_EMAIL) String email) {
    }

    /** Só admin. {@code {"email": null}} gera um convite que serve para qualquer e-mail. */
    @PostMapping("/api/admin/convites")
    @ResponseStatus(HttpStatus.CREATED)
    ConviteCriado criar(@Valid @RequestBody(required = false) CriarRequest req, @AuthenticationPrincipal Jwt jwt) {
        loginRecente.exigir(jwt);
        return service.criar(currentOwner.id(), req == null ? null : req.email());
    }

    @GetMapping("/api/admin/convites")
    List<ConviteResumo> listar() {
        return service.listar(currentOwner.id());
    }

    @DeleteMapping("/api/admin/convites/{id}")
    ResponseEntity<Void> cancelar(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        loginRecente.exigir(jwt);
        service.cancelar(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }
}
