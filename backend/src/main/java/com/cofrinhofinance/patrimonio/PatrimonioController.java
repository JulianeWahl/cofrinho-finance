package com.cofrinhofinance.patrimonio;

import java.net.URI;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.owner.CurrentOwner;
import com.cofrinhofinance.patrimonio.InvestimentoDtos.InvestimentoRequest;
import com.cofrinhofinance.patrimonio.InvestimentoDtos.InvestimentoResponse;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Evolucao;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Rendimento;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.ReservaRequest;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Resumo;

import jakarta.validation.Valid;

@RestController
class PatrimonioController {

    private final PatrimonioService patrimonio;
    private final InvestimentoService investimentos;
    private final CurrentOwner currentOwner;

    PatrimonioController(PatrimonioService patrimonio, InvestimentoService investimentos, CurrentOwner currentOwner) {
        this.patrimonio = patrimonio;
        this.investimentos = investimentos;
        this.currentOwner = currentOwner;
    }

    @GetMapping("/api/patrimonio")
    Resumo resumo() {
        return patrimonio.resumo(currentOwner.id());
    }

    @GetMapping("/api/patrimonio/evolucao")
    Evolucao evolucao() {
        return patrimonio.evolucao(currentOwner.id());
    }

    @GetMapping("/api/patrimonio/rendimento")
    Rendimento rendimento() {
        return patrimonio.rendimento(currentOwner.id());
    }

    @PutMapping("/api/patrimonio/reserva")
    Resumo reserva(@Valid @RequestBody ReservaRequest req) {
        return patrimonio.definirReserva(currentOwner.id(), req);
    }

    @GetMapping("/api/investimentos")
    List<InvestimentoResponse> listar() {
        return investimentos.listar(currentOwner.id());
    }

    @PostMapping("/api/investimentos")
    ResponseEntity<InvestimentoResponse> criar(@Valid @RequestBody InvestimentoRequest req) {
        InvestimentoResponse r = investimentos.criar(currentOwner.id(), req);
        return ResponseEntity.created(URI.create("/api/investimentos/" + r.id())).body(r);
    }

    @PutMapping("/api/investimentos/{id}")
    InvestimentoResponse editar(@PathVariable Long id, @Valid @RequestBody InvestimentoRequest req) {
        return investimentos.editar(currentOwner.id(), id, req);
    }

    @DeleteMapping("/api/investimentos/{id}")
    ResponseEntity<Void> excluir(@PathVariable Long id) {
        investimentos.excluir(currentOwner.id(), id);
        return ResponseEntity.noContent().build();
    }
}
