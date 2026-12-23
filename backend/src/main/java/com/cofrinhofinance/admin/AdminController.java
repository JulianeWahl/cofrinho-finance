package com.cofrinhofinance.admin;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.admin.RegistroAdmin.Linha;
import com.cofrinhofinance.auth.AdminUsuarios;
import com.cofrinhofinance.auth.LoginRecente;
import com.cofrinhofinance.config.AppProperties.ModoCadastro;
import com.cofrinhofinance.owner.CurrentOwner;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

/**
 * Área de admin. A trava de verdade é o SoAdmin no SecurityConfig (403 para quem não é admin);
 * as ações que mudam algo ainda pedem login recente e ficam no registro.
 * Nenhuma rota daqui devolve dado financeiro.
 */
@RestController
@RequestMapping("/api/admin")
class AdminController {

    private final Configuracao configuracao;
    private final RegistroAdmin registro;
    private final AdminUsuarios usuarios;
    private final LoginRecente loginRecente;
    private final CurrentOwner currentOwner;
    private final Metricas metricas;
    private final ListaDeUsuarios lista;

    AdminController(Configuracao configuracao, RegistroAdmin registro, AdminUsuarios usuarios,
                    LoginRecente loginRecente, CurrentOwner currentOwner, Metricas metricas, ListaDeUsuarios lista) {
        this.metricas = metricas;
        this.lista = lista;
        this.configuracao = configuracao;
        this.registro = registro;
        this.usuarios = usuarios;
        this.loginRecente = loginRecente;
        this.currentOwner = currentOwner;
    }

    record CadastroResponse(ModoCadastro modo, ModoCadastro padrao) {
    }

    record CadastroRequest(@NotNull ModoCadastro modo) {
    }

    @GetMapping("/cadastro")
    CadastroResponse cadastro() {
        return new CadastroResponse(configuracao.modoCadastro(), configuracao.padrao());
    }

    @PutMapping("/cadastro")
    @Transactional
    CadastroResponse mudarCadastro(@Valid @RequestBody CadastroRequest req, @AuthenticationPrincipal Jwt jwt) {
        loginRecente.exigir(jwt);
        ModoCadastro antes = configuracao.modoCadastro();
        if (antes != req.modo()) {
            configuracao.mudarModoCadastro(req.modo());
            registro.registrar(currentOwner.id(), RegistroAdmin.Acao.MODO_CADASTRO, null, null,
                    antes.name() + " para " + req.modo().name());
        }
        return cadastro();
    }

    @GetMapping("/metricas")
    Metricas.Painel metricas(@RequestParam(defaultValue = "1M") String periodo) {
        return metricas.painel(periodo);
    }

    @GetMapping("/usuarios")
    List<ListaDeUsuarios.Usuario> usuarios() {
        return lista.todos();
    }

    @PostMapping("/usuarios/{id}/desativar")
    ResponseEntity<Void> desativar(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        loginRecente.exigir(jwt);
        usuarios.desativar(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/usuarios/{id}/reativar")
    ResponseEntity<Void> reativar(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        loginRecente.exigir(jwt);
        usuarios.reativar(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/usuarios/{id}/reenviar-codigo")
    ResponseEntity<Void> reenviarCodigo(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        loginRecente.exigir(jwt);
        usuarios.reenviarCodigo(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/registro")
    List<Linha> registro() {
        return registro.ultimas(200);
    }
}
