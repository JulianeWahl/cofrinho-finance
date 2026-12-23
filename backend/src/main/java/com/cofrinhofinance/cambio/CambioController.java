package com.cofrinhofinance.cambio;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** A cotação que todas as telas usam para converter (só quando a pessoa escolhe converter). */
@RestController
@RequestMapping("/api/cotacoes")
class CambioController {

    private final Cambio cambio;

    CambioController(Cambio cambio) {
        this.cambio = cambio;
    }

    @GetMapping
    Cambio.Cotacoes atuais() {
        return cambio.atuais();
    }
}
