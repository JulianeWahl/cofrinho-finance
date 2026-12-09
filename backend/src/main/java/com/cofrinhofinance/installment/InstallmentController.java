package com.cofrinhofinance.installment;

import java.net.URI;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.installment.InstallmentDtos.InstallmentListResponse;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentRequest;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentResponse;
import com.cofrinhofinance.installment.InstallmentDtos.Status;
import com.cofrinhofinance.owner.CurrentOwner;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/installments")
class InstallmentController {

    private final InstallmentService service;
    private final CurrentOwner currentOwner;

    InstallmentController(InstallmentService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    /** ?status=ATIVO|FINALIZADO (opcional). O resumo considera sempre os em andamento. */
    @GetMapping
    InstallmentListResponse list(@RequestParam(required = false) Status status) {
        return service.list(currentOwner.id(), status);
    }

    @PostMapping
    ResponseEntity<InstallmentResponse> create(@Valid @RequestBody InstallmentRequest req) {
        InstallmentResponse created = service.create(currentOwner.id(), req);
        return ResponseEntity.created(URI.create("/api/installments/" + created.id())).body(created);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }
}
