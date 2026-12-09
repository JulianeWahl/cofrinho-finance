package com.cofrinhofinance.telegram;

import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import com.cofrinhofinance.config.AppProperties;

/**
 * Envia mensagens por iniciativa do cofrinho (sem ser resposta a um comando).
 * Sem TELEGRAM_BOT_TOKEN não faz nada. O token nunca é logado.
 */
@Component
class TelegramSender {

    private static final Logger log = LoggerFactory.getLogger(TelegramSender.class);
    /** Limite da Bot API para o texto de uma mensagem. */
    static final int MAX_TEXTO = 4096;

    private final String token;
    private final RestClient http;

    TelegramSender(AppProperties props) {
        this.token = props.telegram().botToken();
        this.http = RestClient.builder().baseUrl("https://api.telegram.org").build();
    }

    boolean ativo() {
        return StringUtils.hasText(token);
    }

    /** @return true se o Telegram aceitou a mensagem */
    boolean enviar(long chatId, String texto) {
        if (!ativo()) {
            return false;
        }
        String t = texto.length() <= MAX_TEXTO ? texto : texto.substring(0, MAX_TEXTO - 1) + "…";
        try {
            http.post()
                    .uri("/bot{token}/sendMessage", token)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("chat_id", chatId, "text", t))
                    .retrieve()
                    .toBodilessEntity();
            return true;
        } catch (RuntimeException e) {
            // a mensagem do RestClient pode conter a URL com o token: não a propagamos
            log.warn("Falha ao enviar mensagem pelo Telegram ({}).", e.getClass().getSimpleName());
            return false;
        }
    }
}
