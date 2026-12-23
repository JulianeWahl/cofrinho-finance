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
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.PageResponse;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.owner.CurrentOwner;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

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
     * GET /api/transactions?accountId=&moeda=&categoryId=&tipo=&from=&to=&q=&ocultas=false&page=0&size=50&sort=valor,desc
     * Padrão: mais recentes primeiro, sem as ocultas.
     */
    @GetMapping
    PageResponse<TransactionResponse> list(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) Moeda moeda,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) Tipo tipo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) @Size(max = 100) String q,
            @RequestParam(defaultValue = "false") boolean ocultas,
            @PageableDefault(size = 50)
            @SortDefault.SortDefaults({
                    @SortDefault(sort = "data", direction = Sort.Direction.DESC),
                    @SortDefault(sort = "id", direction = Sort.Direction.DESC)}) Pageable pageable) {
        TransactionFilter f = service.filter(currentOwner.id(), accountId, moeda, categoryId, tipo, from, to, q, ocultas);
        return service.list(currentOwner.id(), f, pageable);
    }

    /** Totais (quantidade, receitas, despesas) da mesma busca, por moeda. */
    @GetMapping("/totals")
    TransactionTotals totals(
            @RequestParam(required = false) Long accountId,
            @RequestParam(required = false) Moeda moeda,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) Tipo tipo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) @Size(max = 100) String q,
            @RequestParam(defaultValue = "false") boolean ocultas) {
        TransactionFilter f = service.filter(currentOwner.id(), accountId, moeda, categoryId, tipo, from, to, q, ocultas);
        return service.totals(currentOwner.id(), f);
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

    /** {"oculta": true} esconde dos relatórios; false mostra de novo. */
    @PatchMapping("/{id}/oculta")
    TransactionResponse setOculta(@PathVariable Long id, @Valid @RequestBody OcultaRequest req) {
        return service.setOculta(currentOwner.id(), id, req.oculta());
    }

    /** Quantos outros lançamentos têm a mesma descrição e outra categoria. */
    @GetMapping("/{id}/mesma-descricao")
    TransactionService.MesmaDescricao mesmaDescricao(@PathVariable Long id) {
        return service.mesmaDescricao(currentOwner.id(), id);
    }

    /** Aplica a categoria deste lançamento aos outros com a mesma descrição. */
    @PostMapping("/{id}/aplicar-categoria")
    java.util.Map<String, Integer> aplicarCategoria(@PathVariable Long id) {
        return java.util.Map.of("atualizados", service.aplicarCategoriaAosParecidos(currentOwner.id(), id));
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }

    record OcultaRequest(@NotNull Boolean oculta) {
    }
}
