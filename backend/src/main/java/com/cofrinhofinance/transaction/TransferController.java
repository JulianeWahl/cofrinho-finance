package com.cofrinhofinance.transaction;

import java.net.URI;
import java.util.UUID;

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
@RequestMapping("/api/transfers")
class TransferController {

    private final TransferService service;
    private final CurrentOwner currentOwner;

    TransferController(TransferService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    @GetMapping("/{id}")
    TransferResponse get(@PathVariable UUID id) {
        return service.get(currentOwner.id(), id);
    }

    @PostMapping
    ResponseEntity<TransferResponse> create(@Valid @RequestBody TransferRequest req) {
        TransferResponse created = service.create(currentOwner.id(), req);
        return ResponseEntity.created(URI.create("/api/transfers/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    TransferResponse update(@PathVariable UUID id, @Valid @RequestBody TransferRequest req) {
        return service.update(currentOwner.id(), id, req);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable UUID id) {
        service.delete(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }
}
