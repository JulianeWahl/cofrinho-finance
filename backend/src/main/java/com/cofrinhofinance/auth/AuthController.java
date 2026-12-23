package com.cofrinhofinance.auth;

import com.cofrinhofinance.config.AppProperties;
import com.cofrinhofinance.config.IpDoCliente;

import jakarta.servlet.http.HttpServletRequest;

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
import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.config.TextoLimpoConfig.TextoCru;

import tools.jackson.databind.annotation.JsonDeserialize;
import com.cofrinhofinance.config.AppProperties.ModoCadastro;
import com.cofrinhofinance.owner.CurrentOwner;
import com.cofrinhofinance.owner.Owner;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/auth")
class AuthController {

    private final AuthService service;
    private final CadastroService cadastro;
    private final GoogleService google;
    private final CurrentOwner currentOwner;
    private final IpDoCliente ips;
    private final AppProperties props;

    AuthController(AuthService service, CadastroService cadastro, GoogleService google, CurrentOwner currentOwner,
                   IpDoCliente ips, AppProperties props) {
        this.service = service;
        this.cadastro = cadastro;
        this.google = google;
        this.currentOwner = currentOwner;
        this.ips = ips;
        this.props = props;
    }

    // ------------------------------------------------------------------ sem login

    /** Retorna o JWT a ser enviado em "Authorization: Bearer ...". */
    @PostMapping("/login")
    LoginResponse login(@Valid @RequestBody LoginRequest req, HttpServletRequest http,
                        @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String aparelho) {
        return service.login(req, ips.de(http), aparelho);
    }

    /** @param googleClientId null = sem o botão "Entrar com Google" */
    record ModoResponse(ModoCadastro modo, String googleClientId) {
    }

    /** Se a tela mostra "Criar conta" (ABERTO, CONVITE ou FECHADO) e o botão do Google. */
    @GetMapping("/cadastro")
    ModoResponse modoDoCadastro() {
        return new ModoResponse(cadastro.modo(), props.google().configurado() ? props.google().clientId().trim() : null);
    }

    static final String MSG_SENHA_MAXIMA = "A senha pode ter até " + Limites.SENHA_MAXIMA + " caracteres.";

    record GoogleRequest(@NotBlank @Size(max = 4096) String credencial, @Size(max = 100) String convite) {
    }

    /** Token de identidade do botão do Google: entra (ou cria a conta, conforme o modo do cadastro). */
    @PostMapping("/google")
    LoginResponse entrarComGoogle(@Valid @RequestBody GoogleRequest req, HttpServletRequest http,
                                  @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String aparelho) {
        return google.entrar(req.credencial(), req.convite(), ips.de(http), aparelho);
    }

    record CadastroRequest(@NotBlank @Size(max = Limites.NOME, message = Limites.MSG_NOME) String nome,
                           @NotBlank @Email(message = Limites.MSG_EMAIL) @Pattern(regexp = "\\S+", message = Limites.MSG_EMAIL)
                           @Size(max = Limites.EMAIL, message = Limites.MSG_EMAIL) String email,
                           @NotBlank @Size(max = Limites.SENHA_MAXIMA, message = MSG_SENHA_MAXIMA)
                           @JsonDeserialize(using = TextoCru.class) String senha,
                           @Size(max = 100) String convite) {
    }

    @PostMapping("/cadastro")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Mensagem cadastrar(@Valid @RequestBody CadastroRequest req, HttpServletRequest http) {
        return cadastro.cadastrar(req.nome(), req.email(), req.senha(), req.convite(), ips.de(http));
    }

    record CodigoRequest(@NotBlank @Size(max = Limites.EMAIL, message = Limites.MSG_EMAIL) String email,
                         @NotBlank @Pattern(regexp = "\\d{6}", message = Limites.MSG_CODIGO) String codigo) {
    }

    /** Código certo: e-mail confirmado e já devolve o token, como o login. */
    @PostMapping("/confirmar-email")
    LoginResponse confirmarEmail(@Valid @RequestBody CodigoRequest req, HttpServletRequest http,
                                 @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String aparelho) {
        return cadastro.confirmarEmail(req.email(), req.codigo(), ips.de(http), aparelho);
    }

    record EmailRequest(@NotBlank @Size(max = Limites.EMAIL, message = Limites.MSG_EMAIL) String email) {
    }

    @PostMapping("/reenviar-codigo")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Mensagem reenviarCodigo(@Valid @RequestBody EmailRequest req, HttpServletRequest http) {
        return cadastro.reenviarCodigo(req.email(), ips.de(http));
    }

    @PostMapping("/esqueci-senha")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Mensagem esqueciSenha(@Valid @RequestBody EmailRequest req, HttpServletRequest http) {
        return cadastro.esqueciSenha(req.email(), ips.de(http));
    }

    record RedefinirRequest(@NotBlank @Size(max = Limites.EMAIL, message = Limites.MSG_EMAIL) String email,
                            @NotBlank @Pattern(regexp = "\\d{6}", message = Limites.MSG_CODIGO) String codigo,
                            @NotBlank @Size(max = Limites.SENHA_MAXIMA, message = MSG_SENHA_MAXIMA)
                            @JsonDeserialize(using = TextoCru.class) String senha) {
    }

    @PostMapping("/redefinir-senha")
    Mensagem redefinirSenha(@Valid @RequestBody RedefinirRequest req, HttpServletRequest http) {
        return cadastro.redefinirSenha(req.email(), req.codigo(), req.senha(), ips.de(http));
    }

    // ------------------------------------------------------------------ com login

    /** Usuário do token atual (útil para o frontend validar a sessão ao abrir). */
    @GetMapping("/me")
    OwnerResponse me() {
        return service.me(currentOwner.id());
    }

    record PerfilRequest(@NotBlank @Size(max = Limites.NOME, message = Limites.MSG_NOME) String nome) {
    }

    /** Muda o nome exibido. */
    @PatchMapping("/me")
    OwnerResponse rename(@Valid @RequestBody PerfilRequest req) {
        return service.rename(currentOwner.id(), req.nome());
    }

    record AvatarRequest(@NotNull(message = MSG_AVATAR) @Min(value = 1, message = MSG_AVATAR)
                         @Max(value = Owner.AVATARES, message = MSG_AVATAR) Integer avatar) {
    }

    static final String MSG_AVATAR = "Escolha um dos 10 gatinhos.";

    /** Troca o avatar (um dos 10 gatinhos). */
    @PutMapping("/me/avatar")
    OwnerResponse trocarAvatar(@Valid @RequestBody AvatarRequest req) {
        return service.trocarAvatar(currentOwner.id(), req.avatar());
    }

    /** O tour de boas-vindas foi visto ou pulado. */
    @PutMapping("/me/tour")
    OwnerResponse verTour() {
        return service.verTour(currentOwner.id());
    }

    /** Encerra esta sessão: o token deixa de valer na hora. */
    @PostMapping("/logout")
    ResponseEntity<Void> logout(@AuthenticationPrincipal Jwt jwt) {
        service.logout(jwt.getClaimAsString(TokenService.SESSAO));
        return ResponseEntity.noContent().build();
    }

    /** A atual pode ser antiga e longa (até 200); a nova segue a regra de hoje. */
    record TrocarSenhaRequest(@NotBlank @Size(max = 200) @JsonDeserialize(using = TextoCru.class) String senhaAtual,
                              @NotBlank @Size(max = Limites.SENHA_MAXIMA, message = MSG_SENHA_MAXIMA)
                              @JsonDeserialize(using = TextoCru.class) String senhaNova) {
    }

    /** Pede a senha atual; os outros aparelhos conectados saem. */
    @PutMapping("/senha")
    Mensagem trocarSenha(@Valid @RequestBody TrocarSenhaRequest req, @AuthenticationPrincipal Jwt jwt) {
        return cadastro.trocarSenha(currentOwner.id(), jwt.getClaimAsString(TokenService.SESSAO),
                req.senhaAtual(), req.senhaNova());
    }
}
