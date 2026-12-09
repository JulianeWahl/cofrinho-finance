package com.cofrinhofinance.openfinance;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.openfinance.OpenFinanceService.Conexao;
import com.cofrinhofinance.openfinance.OpenFinanceService.Sincronizacao;
import com.cofrinhofinance.openfinance.OpenFinanceService.Status;
import com.cofrinhofinance.owner.CurrentOwner;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

@RestController
@RequestMapping("/api/open-finance")
class OpenFinanceController {

    private final OpenFinanceService service;
    private final CurrentOwner currentOwner;

    OpenFinanceController(OpenFinanceService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    @GetMapping
    Status status() {
        return service.status(currentOwner.id());
    }

    /** Token de 30 min para abrir o widget da Pluggy. */
    @PostMapping("/connect-token")
    Map<String, String> connectToken(@RequestBody(required = false) ConnectTokenRequest req) {
        return Map.of("accessToken", service.connectToken(currentOwner.id(), req == null ? null : req.conexaoId()));
    }

    record ConnectTokenRequest(Long conexaoId) {
    }

    @PostMapping("/conexoes")
    Conexao registrar(@Valid @RequestBody RegistrarRequest req) {
        return service.registrar(currentOwner.id(), req.itemId());
    }

    record RegistrarRequest(@NotBlank @Pattern(regexp = "[A-Za-z0-9-]{8,64}") String itemId) {
    }

    @PostMapping("/conexoes/{id}/sincronizar")
    Sincronizacao sincronizar(@PathVariable Long id) {
        return service.sincronizar(currentOwner.id(), id);
    }

    @DeleteMapping("/conexoes/{id}")
    ResponseEntity<Void> excluir(@PathVariable Long id) {
        service.excluir(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }

    /** {@code {"accountId": 3}} liga; {@code {"accountId": null}} desliga. */
    @PutMapping("/contas/{id}")
    Conexao ligar(@PathVariable Long id, @RequestBody LigarRequest req) {
        return service.ligar(currentOwner.id(), id, req.accountId());
    }

    record LigarRequest(Long accountId) {
    }
}
