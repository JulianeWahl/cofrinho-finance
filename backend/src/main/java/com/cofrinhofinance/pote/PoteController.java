package com.cofrinhofinance.pote;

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
import com.cofrinhofinance.pote.PoteDtos.MovimentoRequest;
import com.cofrinhofinance.pote.PoteDtos.MovimentoResponse;
import com.cofrinhofinance.pote.PoteDtos.Movimentado;
import com.cofrinhofinance.pote.PoteDtos.PoteRequest;
import com.cofrinhofinance.pote.PoteDtos.PoteResponse;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/potes")
class PoteController {

    private final PoteService service;
    private final CurrentOwner currentOwner;

    PoteController(PoteService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    @GetMapping
    List<PoteResponse> listar() {
        return service.listar(currentOwner.id());
    }

    @GetMapping("/{id}")
    PoteResponse obter(@PathVariable Long id) {
        return service.obter(currentOwner.id(), id);
    }

    @PostMapping
    ResponseEntity<PoteResponse> criar(@Valid @RequestBody PoteRequest req) {
        PoteResponse r = service.criar(currentOwner.id(), req);
        return ResponseEntity.created(URI.create("/api/potes/" + r.id())).body(r);
    }

    @PutMapping("/{id}")
    PoteResponse editar(@PathVariable Long id, @Valid @RequestBody PoteRequest req) {
        return service.editar(currentOwner.id(), id, req);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> excluir(@PathVariable Long id) {
        service.excluir(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/movimentos")
    List<MovimentoResponse> movimentos(@PathVariable Long id) {
        return service.movimentos(currentOwner.id(), id);
    }

    @PostMapping("/{id}/movimentos")
    Movimentado movimentar(@PathVariable Long id, @Valid @RequestBody MovimentoRequest req) {
        return service.movimentar(currentOwner.id(), id, req, PoteMovimento.Origem.APP);
    }

    @DeleteMapping("/{id}/movimentos/{movimentoId}")
    PoteResponse desfazer(@PathVariable Long id, @PathVariable Long movimentoId) {
        return service.desfazer(currentOwner.id(), id, movimentoId);
    }
}
