package com.cofrinhofinance.telegram;

import java.time.Duration;

import com.cofrinhofinance.common.LimiteDeUso;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.config.AppProperties;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;

/**
 * Recebe os updates do Telegram. Rota pública no Spring Security, protegida pelo
 * header secreto que o próprio Telegram envia (definido no setWebhook).
 *
 * A resposta ao Telegram já carrega a mensagem de volta ({"method": "sendMessage", ...}),
 * então não é preciso chamar a Bot API a cada comando.
 */
@RestController
@RequestMapping("/api/integration")
class TelegramWebhookController {

    static final String SECRET_HEADER = "X-Telegram-Bot-Api-Secret-Token";
    private static final Logger log = LoggerFactory.getLogger(TelegramWebhookController.class);

    private final byte[] secret;
    private final OwnerRepository owners;
    private final BotService bot;
    private final RecentUpdates recent;
    private final VinculoService vinculos;
    private final LimiteDeUso limite;

    /** Mensagens por conversa a cada minuto (ninguém digita mais rápido que isso à mão). */
    static final int MAX_POR_MINUTO = 20;

    TelegramWebhookController(AppProperties props, OwnerRepository owners, BotService bot, RecentUpdates recent,
                              VinculoService vinculos, LimiteDeUso limite) {
        String s = props.telegram().webhookSecret();
        this.secret = StringUtils.hasText(s) ? s.getBytes(StandardCharsets.UTF_8) : null;
        this.owners = owners;
        this.bot = bot;
        this.recent = recent;
        this.vinculos = vinculos;
        this.limite = limite;
        if (secret == null) {
            log.warn("TELEGRAM_WEBHOOK_SECRET não definido: o webhook do Telegram recusará todas as chamadas.");
        }
    }

    @PostMapping("/telegram-webhook")
    ResponseEntity<Map<String, Object>> webhook(
            @RequestHeader(name = SECRET_HEADER, required = false) String header,
            @RequestBody TelegramUpdate update) {

        if (!validSecret(header)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        // Respondemos 200 a tudo que não for processável para o Telegram não ficar reenviando.
        if (update.message() == null || update.message().chat() == null || update.message().text() == null) {
            return ResponseEntity.ok().build();
        }
        Long chatId = update.message().chat().id();
        if (!recent.firstTime(update.updateId())) {
            log.info("Update {} repetido ignorado.", update.updateId());
            return ResponseEntity.ok().build();
        }
        if (limite.tentar("bot:" + chatId, MAX_POR_MINUTO, Duration.ofMinutes(1)) != null) {
            return responder(chatId, "⏳ Muitas mensagens seguidas. Espere um minuto e mande de novo.");
        }
        String texto = update.message().text();
        Owner owner = owners.findByTelegramChatId(chatId).orElse(null);
        if (owner == null) {
            // chat de ninguém: só a explicação de como vincular (ou o próprio vínculo)
            try {
                return responder(chatId, vinculos.chatSemVinculo(chatId, texto));
            } catch (RuntimeException e) {
                log.error("Erro ao vincular um chat do Telegram", e);
                return responder(chatId, "❌ Erro inesperado. Tente de novo em instantes.");
            }
        }
        if (owner.isDesativado()) {
            return responder(chatId, "Esta conta do Cofrinho foi desativada. Fale com quem administra o cofrinho.");
        }
        if (VinculoService.ehPedidoDeVinculo(texto)) {
            return responder(chatId, "Este chat já está ligado à conta de " + owner.getNome()
                    + ". Para ligar a outra conta, desvincule primeiro no app (Configurações › Bot).");
        }

        String reply;
        try {
            reply = bot.handle(owner.getId(), texto);
        } catch (RuntimeException e) {
            log.error("Erro processando comando do Telegram", e);
            reply = "❌ Erro inesperado ao processar o comando. Tente novamente.";
        }
        return responder(chatId, reply);
    }

    private static ResponseEntity<Map<String, Object>> responder(Long chatId, String texto) {
        return ResponseEntity.ok(Map.of("method", "sendMessage", "chat_id", chatId, "text", texto));
    }

    /** Comparação em tempo constante. */
    private boolean validSecret(String header) {
        return secret != null && header != null
                && MessageDigest.isEqual(secret, header.getBytes(StandardCharsets.UTF_8));
    }
}
