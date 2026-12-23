package com.cofrinhofinance.telegram;

import java.time.Instant;
import java.util.regex.Pattern;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.config.AppProperties;
import com.cofrinhofinance.owner.CurrentOwner;

@RestController
@RequestMapping("/api/bot")
class BotInfoController {

    /** Regra do Telegram para usuários: 5 a 32 letras, números ou "_". */
    private static final Pattern USUARIO = Pattern.compile("[A-Za-z0-9_]{5,32}");

    record BotInfo(String usuario, String link) {
    }

    /** O bot deste servidor e se o chat do usuário logado já está ligado à conta. */
    record BotStatus(String usuario, String link, boolean vinculado) {
    }

    /** {@code link} já leva o código (t.me/bot?start=123456): abrir no celular vincula direto. */
    record VinculoResponse(String codigo, Instant expiraEm, String link) {
    }

    private final BotInfo info;
    private final VinculoService vinculos;
    private final CurrentOwner currentOwner;

    BotInfoController(AppProperties props, VinculoService vinculos, CurrentOwner currentOwner) {
        this.info = info(props.telegram() == null ? null : props.telegram().botUsername());
        this.vinculos = vinculos;
        this.currentOwner = currentOwner;
    }

    @GetMapping
    BotStatus status() {
        return new BotStatus(info.usuario(), info.link(), vinculos.vinculado(currentOwner.id()));
    }

    @PostMapping("/vinculo")
    VinculoResponse gerarCodigo() {
        VinculoService.CodigoGerado c = vinculos.gerar(currentOwner.id());
        return new VinculoResponse(c.codigo(), c.expiraEm(), info.link() == null ? null : info.link() + "?start=" + c.codigo());
    }

    @DeleteMapping("/vinculo")
    ResponseEntity<Void> desvincular() {
        vinculos.desvincular(currentOwner.id());
        return ResponseEntity.noContent().build();
    }

    /** Aceita "meu_bot" ou "@meu_bot"; qualquer outra coisa conta como não configurado. */
    static BotInfo info(String configurado) {
        String u = configurado == null ? "" : configurado.strip();
        if (u.startsWith("@")) {
            u = u.substring(1);
        }
        return USUARIO.matcher(u).matches() ? new BotInfo(u, "https://t.me/" + u) : new BotInfo(null, null);
    }
}
