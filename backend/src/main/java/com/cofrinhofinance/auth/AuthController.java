package com.cofrinhofinance.auth;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.auth.CadastroService.Mensagem;
import com.cofrinhofinance.config.AppProperties.ModoCadastro;
import com.cofrinhofinance.owner.CurrentOwner;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/auth")
class AuthController {

    private final AuthService service;
    private final CadastroService cadastro;
    private final CurrentOwner currentOwner;

    AuthController(AuthService service, CadastroService cadastro, CurrentOwner currentOwner) {
        this.service = service;
        this.cadastro = cadastro;
        this.currentOwner = currentOwner;
    }

    // ------------------------------------------------------------------ sem login

    /** Retorna o JWT a ser enviado em "Authorization: Bearer ...". */
    @PostMapping("/login")
    LoginResponse login(@Valid @RequestBody LoginRequest req,
                        @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String aparelho) {
        return service.login(req, aparelho);
    }

    record ModoResponse(ModoCadastro modo) {
    }

    /** Se a tela mostra "Criar conta": ABERTO, CONVITE ou FECHADO. */
    @GetMapping("/cadastro")
    ModoResponse modoDoCadastro() {
        return new ModoResponse(cadastro.modo());
    }

    record CadastroRequest(@NotBlank @Size(max = 100) String nome,
                           @NotBlank @Email @Size(max = 255) String email,
                           @NotBlank @Size(max = 200) String senha,
                           @Size(max = 100) String convite) {
    }

    @PostMapping("/cadastro")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Mensagem cadastrar(@Valid @RequestBody CadastroRequest req) {
        return cadastro.cadastrar(req.nome(), req.email(), req.senha(), req.convite());
    }

    record CodigoRequest(@NotBlank @Size(max = 255) String email, @NotBlank @Size(max = 20) String codigo) {
    }

    /** Código certo: e-mail confirmado e já devolve o token, como o login. */
    @PostMapping("/confirmar-email")
    LoginResponse confirmarEmail(@Valid @RequestBody CodigoRequest req,
                                 @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String aparelho) {
        return cadastro.confirmarEmail(req.email(), req.codigo(), aparelho);
    }

    record EmailRequest(@NotBlank @Size(max = 255) String email) {
    }

    @PostMapping("/reenviar-codigo")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Mensagem reenviarCodigo(@Valid @RequestBody EmailRequest req) {
        return cadastro.reenviarCodigo(req.email());
    }

    @PostMapping("/esqueci-senha")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Mensagem esqueciSenha(@Valid @RequestBody EmailRequest req) {
        return cadastro.esqueciSenha(req.email());
    }

    record RedefinirRequest(@NotBlank @Size(max = 255) String email, @NotBlank @Size(max = 20) String codigo,
                            @NotBlank @Size(max = 200) String senha) {
    }

    @PostMapping("/redefinir-senha")
    Mensagem redefinirSenha(@Valid @RequestBody RedefinirRequest req) {
        return cadastro.redefinirSenha(req.email(), req.codigo(), req.senha());
    }

    // ------------------------------------------------------------------ com login

    /** Usuário do token atual (útil para o frontend validar a sessão ao abrir). */
    @GetMapping("/me")
    OwnerResponse me() {
        return service.me(currentOwner.id());
    }

    record PerfilRequest(@NotBlank @Size(max = 100) String nome) {
    }

    /** Muda o nome exibido. */
    @PatchMapping("/me")
    OwnerResponse rename(@Valid @RequestBody PerfilRequest req) {
        return service.rename(currentOwner.id(), req.nome());
    }

    /** Encerra esta sessão: o token deixa de valer na hora. */
    @PostMapping("/logout")
    ResponseEntity<Void> logout(@AuthenticationPrincipal Jwt jwt) {
        service.logout(jwt.getClaimAsString(TokenService.SESSAO));
        return ResponseEntity.noContent().build();
    }

    record TrocarSenhaRequest(@NotBlank @Size(max = 200) String senhaAtual, @NotBlank @Size(max = 200) String senhaNova) {
    }

    /** Pede a senha atual; os outros aparelhos conectados saem. */
    @PutMapping("/senha")
    Mensagem trocarSenha(@Valid @RequestBody TrocarSenhaRequest req, @AuthenticationPrincipal Jwt jwt) {
        return cadastro.trocarSenha(currentOwner.id(), jwt.getClaimAsString(TokenService.SESSAO),
                req.senhaAtual(), req.senhaNova());
    }
}
