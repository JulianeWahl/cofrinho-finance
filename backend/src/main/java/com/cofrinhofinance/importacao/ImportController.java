package com.cofrinhofinance.importacao;

import java.io.IOException;
import java.time.Duration;
import java.util.Locale;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.LimiteDeUso;
import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.importacao.ImportDtos.ConfirmarRequest;
import com.cofrinhofinance.importacao.ImportDtos.Previa;
import com.cofrinhofinance.importacao.ImportDtos.Resultado;
import com.cofrinhofinance.owner.CurrentOwner;
import com.cofrinhofinance.transaction.Origem;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/imports")
class ImportController {

    /** Extratos OFX de um ano inteiro ficam bem abaixo disso. */
    static final long MAX_BYTES = Limites.OFX_BYTES;
    /** Por usuário: prévias e confirmações a cada 10 minutos (lê e grava muito de uma vez). */
    static final int MAX_POR_JANELA = 30;
    static final Duration JANELA = Duration.ofMinutes(10);

    private final ImportService service;
    private final CurrentOwner currentOwner;
    private final LimiteDeUso limite;

    ImportController(ImportService service, CurrentOwner currentOwner, LimiteDeUso limite) {
        this.service = service;
        this.currentOwner = currentOwner;
        this.limite = limite;
    }

    private void contarUso() {
        limite.usar("importacao:" + currentOwner.id(), MAX_POR_JANELA, JANELA,
                "Muitas importações seguidas. Espere alguns minutos e tente de novo.");
    }

    /**
     * Lê o arquivo e mostra o que seria importado; não grava nada. Sem {@code accountId},
     * a conta sai do próprio arquivo (moeda do CURDEF): uma igual que já existe, ou uma nova.
     */
    @PostMapping(path = "/ofx/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    Previa preview(@RequestParam(required = false) Long accountId, @RequestPart("arquivo") MultipartFile arquivo)
            throws IOException {
        contarUso();
        if (arquivo.isEmpty()) {
            throw new BusinessException("Escolha um arquivo .ofx.");
        }
        String nome = arquivo.getOriginalFilename();
        if (nome == null || !nome.toLowerCase(Locale.ROOT).endsWith(".ofx")) {
            throw new BusinessException("Envie um arquivo .ofx (o extrato exportado pelo banco).");
        }
        if (arquivo.getSize() > MAX_BYTES) {
            throw new BusinessException("Arquivo grande demais (máx. 5 MB). Exporte um período menor.");
        }
        return accountId == null
                ? service.previaOfxContaDoArquivo(currentOwner.id(), arquivo.getBytes(), nome)
                : service.previaOfx(currentOwner.id(), accountId, arquivo.getBytes());
    }

    /** Grava os lançamentos escolhidos na prévia. Repetir não duplica. */
    @PostMapping("/ofx/confirm")
    Resultado confirm(@Valid @RequestBody ConfirmarRequest req) {
        contarUso();
        return service.confirmar(currentOwner.id(), req, Origem.OFX);
    }

    /** "Ajustar saldo": lança a diferença (fora dos gastos) para o saldo bater com o do banco na data. */
    @PostMapping("/ajustar-saldo")
    ImportDtos.AjusteSaldo ajustarSaldo(@Valid @RequestBody ImportDtos.AjusteSaldoRequest req) {
        return service.ajustarSaldo(currentOwner.id(), req);
    }
}
