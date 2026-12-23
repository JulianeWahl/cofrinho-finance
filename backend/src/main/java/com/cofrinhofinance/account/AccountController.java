package com.cofrinhofinance.account;

import java.net.URI;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.owner.CurrentOwner;
import com.cofrinhofinance.owner.Owner;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

@RestController
@RequestMapping("/api/accounts")
class AccountController {

    private final AccountService service;
    private final CurrentOwner currentOwner;

    AccountController(AccountService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    @GetMapping
    List<AccountResponse> list() {
        return service.list(currentOwner.id());
    }

    @GetMapping("/{id}")
    AccountResponse get(@PathVariable Long id) {
        return service.get(currentOwner.id(), id);
    }

    @PostMapping
    ResponseEntity<AccountResponse> create(@Valid @RequestBody AccountRequest req) {
        AccountResponse created = service.create(currentOwner.id(), req);
        return ResponseEntity.created(URI.create("/api/accounts/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    AccountResponse update(@PathVariable Long id, @Valid @RequestBody AccountRequest req) {
        return service.update(currentOwner.id(), id, req);
    }

    /** Exclui a conta e tudo o que é dela. */
    record GatinhoRequest(@NotNull(message = AccountRequest.MSG_GATINHO)
                          @Min(value = 1, message = AccountRequest.MSG_GATINHO)
                          @Max(value = Owner.AVATARES, message = AccountRequest.MSG_GATINHO) Integer gatinho) {
    }

    /** Troca o gatinho da conta (um dos 10 dos avatares). Salva na hora, sem o resto do formulário. */
    @PutMapping("/{id}/gatinho")
    AccountResponse trocarGatinho(@PathVariable Long id, @Valid @RequestBody GatinhoRequest req) {
        return service.trocarGatinho(currentOwner.id(), id, req.gatinho());
    }

    record ApagarTudoRequest(@NotNull(message = "Digite APAGAR para confirmar.") String confirmacao) {
    }

    /**
     * Apaga todos os lançamentos e contas de quem está logado. Só com {"confirmacao": "APAGAR"}:
     * a tela pede para digitar a palavra, e a API confere de novo.
     */
    @PostMapping("/apagar-tudo")
    java.util.Map<String, Integer> apagarTudo(@Valid @RequestBody ApagarTudoRequest req) {
        if (!"APAGAR".equals(req.confirmacao())) {
            throw new com.cofrinhofinance.common.BusinessException("Digite APAGAR para confirmar.");
        }
        return java.util.Map.of("contas", service.apagarTudo(currentOwner.id()));
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }
}
