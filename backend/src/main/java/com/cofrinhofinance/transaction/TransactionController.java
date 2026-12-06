package com.cofrinhofinance.transaction;

import java.net.URI;
import java.time.LocalDate;

import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.data.web.SortDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.common.PageResponse;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.owner.CurrentOwner;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/transactions")
class TransactionController {

    private final TransactionService service;
    private final CurrentOwner currentOwner;

    TransactionController(TransactionService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    /**
     * GET /api/transactions?accountId=&categoryId=&tipo=&from=2026-01-01&to=2026-01-31&page=0&size=50&sort=valor,desc
     * Padrão: mais recentes primeiro.
     */
    @GetMapping
    PageResponse<TransactionResponse> list(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) Tipo tipo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @PageableDefault(size = 50)
            @SortDefault.SortDefaults({
                    @SortDefault(sort = "data", direction = Sort.Direction.DESC),
                    @SortDefault(sort = "id", direction = Sort.Direction.DESC)}) Pageable pageable) {
        return service.list(currentOwner.id(), new TransactionFilter(accountId, categoryId, tipo, from, to), pageable);
    }

    @GetMapping("/{id}")
    TransactionResponse get(@PathVariable Long id) {
        return service.get(currentOwner.id(), id);
    }

    @PostMapping
    ResponseEntity<TransactionResponse> create(@Valid @RequestBody TransactionRequest req) {
        TransactionResponse created = service.create(currentOwner.id(), req);
        return ResponseEntity.created(URI.create("/api/transactions/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    TransactionResponse update(@PathVariable Long id, @Valid @RequestBody TransactionRequest req) {
        return service.update(currentOwner.id(), id, req);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }
}
