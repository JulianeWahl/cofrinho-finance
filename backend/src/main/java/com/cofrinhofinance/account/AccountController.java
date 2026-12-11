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

import jakarta.validation.Valid;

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
    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }
}
