package com.cofrinhofinance.recurring;

import java.net.URI;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.owner.CurrentOwner;
import com.cofrinhofinance.recurring.SubscriptionDtos.DetectResponse;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionListResponse;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionRequest;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionResponse;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

@RestController
@RequestMapping("/api/subscriptions")
class SubscriptionController {

    private final SubscriptionService service;
    private final CurrentOwner currentOwner;

    SubscriptionController(SubscriptionService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    @GetMapping
    SubscriptionListResponse list() {
        return service.list(currentOwner.id());
    }

    @PostMapping
    ResponseEntity<SubscriptionResponse> create(@Valid @RequestBody SubscriptionRequest req) {
        SubscriptionResponse created = service.create(currentOwner.id(), req);
        return ResponseEntity.created(URI.create("/api/subscriptions/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    SubscriptionResponse update(@PathVariable Long id, @Valid @RequestBody SubscriptionRequest req) {
        return service.update(currentOwner.id(), id, req);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }

    /** "Não é assinatura" ({"ignorada": true}) ou desfaz ({"ignorada": false}). */
    @PatchMapping("/{id}/ignorada")
    SubscriptionResponse ignorar(@PathVariable Long id, @Valid @RequestBody IgnorarRequest req) {
        return service.ignorar(currentOwner.id(), id, req.ignorada());
    }

    record IgnorarRequest(@NotNull Boolean ignorada) {
    }

    /** Procura cobranças mensais repetidas e cria/atualiza assinaturas a partir delas. */
    @PostMapping("/detect")
    DetectResponse detect() {
        return service.detect(currentOwner.id());
    }
}
