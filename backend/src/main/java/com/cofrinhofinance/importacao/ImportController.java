package com.cofrinhofinance.importacao;

import java.io.IOException;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.cofrinhofinance.common.BusinessException;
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
    static final long MAX_BYTES = 5L * 1024 * 1024;

    private final ImportService service;
    private final CurrentOwner currentOwner;

    ImportController(ImportService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    /**
     * Lê o arquivo e mostra o que seria importado; não grava nada. Sem {@code accountId},
     * a conta sai do próprio arquivo (moeda do CURDEF): uma igual que já existe, ou uma nova.
     */
    @PostMapping(path = "/ofx/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    Previa preview(@RequestParam(required = false) Long accountId, @RequestPart("arquivo") MultipartFile arquivo)
            throws IOException {
        if (arquivo.isEmpty()) {
            throw new BusinessException("Escolha um arquivo .ofx.");
        }
        if (arquivo.getSize() > MAX_BYTES) {
            throw new BusinessException("Arquivo grande demais (máx. 5 MB); exporte um período menor.");
        }
        return accountId == null
                ? service.previaOfxContaDoArquivo(currentOwner.id(), arquivo.getBytes())
                : service.previaOfx(currentOwner.id(), accountId, arquivo.getBytes());
    }

    /** Grava os lançamentos escolhidos na prévia. Repetir não duplica. */
    @PostMapping("/ofx/confirm")
    Resultado confirm(@Valid @RequestBody ConfirmarRequest req) {
        return service.confirmar(currentOwner.id(), req, Origem.OFX);
    }
}
