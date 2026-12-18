package com.cofrinhofinance.telegram;

import java.util.regex.Pattern;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.config.AppProperties;

/** O que a página "Bot" precisa saber: o usuário do bot para o link t.me (se configurado). */
@RestController
@RequestMapping("/api/bot")
class BotInfoController {

    /** Regra do Telegram para usuários: 5 a 32 letras, números ou "_". */
    private static final Pattern USUARIO = Pattern.compile("[A-Za-z0-9_]{5,32}");

    record BotInfo(String usuario, String link) {
    }

    private final BotInfo info;

    BotInfoController(AppProperties props) {
        this.info = info(props.telegram() == null ? null : props.telegram().botUsername());
    }

    @GetMapping
    BotInfo info() {
        return info;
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
