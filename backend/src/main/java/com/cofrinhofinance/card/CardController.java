package com.cofrinhofinance.card;

import java.time.YearMonth;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.card.CardDtos.CardResponse;
import com.cofrinhofinance.card.CardDtos.InvoiceDetail;
import com.cofrinhofinance.card.CardDtos.InvoiceSummary;
import com.cofrinhofinance.owner.CurrentOwner;

/** Cartões são contas do tipo CARTAO; são criados em POST /api/accounts. */
@RestController
@RequestMapping("/api/cards")
class CardController {

    private final CardService service;
    private final CurrentOwner currentOwner;

    CardController(CardService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    @GetMapping
    List<CardResponse> list() {
        return service.list(currentOwner.id());
    }

    @GetMapping("/{id}")
    CardResponse get(@PathVariable Long id) {
        return service.get(currentOwner.id(), id);
    }

    /** Fatura que vence no mês AAAA-MM (padrão: a aberta), com as transações. */
    @GetMapping("/{id}/invoice")
    InvoiceDetail invoice(@PathVariable Long id,
                          @RequestParam(required = false) @DateTimeFormat(pattern = "yyyy-MM") YearMonth mes) {
        return service.invoice(currentOwner.id(), id, mes);
    }

    /** Totais das últimas faturas (padrão 12) até a aberta, mais {@code futuras} seguintes (padrão 0, máx. 12). */
    @GetMapping("/{id}/invoices")
    List<InvoiceSummary> history(@PathVariable Long id, @RequestParam(required = false) Integer meses,
                                 @RequestParam(required = false) Integer futuras) {
        return service.history(currentOwner.id(), id, meses, futuras);
    }
}
