package com.cofrinhofinance.telegram;

import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import com.cofrinhofinance.config.AppProperties;

/**
 * No boot, se TELEGRAM_BOT_TOKEN e TELEGRAM_WEBHOOK_URL estiverem definidos, registra o
 * webhook (com o header secreto) e o menu de comandos. Falhas só geram log.
 * O token nunca é logado.
 */
@Component
class TelegramWebhookRegistrar {

    private static final Logger log = LoggerFactory.getLogger(TelegramWebhookRegistrar.class);
    /** Restrição da Bot API para secret_token. */
    private static final Pattern SECRET_FORMAT = Pattern.compile("[A-Za-z0-9_-]{1,256}");

    // Comandos do Telegram não aceitam hífen: no menu vão com "_" (o bot aceita os dois).
    private static final List<Map<String, String>> COMMANDS = List.of(
            Map.of("command", "gasto", "description", "Registrar despesa: /gasto 25,90 Mercado"),
            Map.of("command", "entrada", "description", "Registrar receita: /entrada 1500 Salário"),
            Map.of("command", "parcelado", "description", "Compra parcelada: /parcelado 1200 10x Eletrônicos"),
            Map.of("command", "desfazer", "description", "Apagar o último lançamento feito pelo bot"),
            Map.of("command", "resumo", "description", "Resumo do mês: /resumo ou /resumo novembro"),
            Map.of("command", "fatura", "description", "Faturas dos cartões"),
            Map.of("command", "assinaturas", "description", "Assinaturas e próximas cobranças"),
            Map.of("command", "patrimonio", "description", "Patrimônio, reserva e vencimentos"),
            Map.of("command", "pote", "description", "Potes: /pote ou /pote viagem 200"),
            Map.of("command", "sincronizar", "description", "Buscar lançamentos dos bancos conectados"),
            Map.of("command", "contas", "description", "Contas e saldo atual"),
            Map.of("command", "categorias", "description", "Listar categorias"),
            Map.of("command", "add_conta", "description", "Criar conta: /add_conta Nubank BRL"),
            Map.of("command", "add_categoria", "description", "Criar categoria: /add_categoria Pet despesa"),
            Map.of("command", "help", "description", "Ajuda"));

    private final AppProperties.Telegram cfg;
    private final RestClient http;

    private final boolean bancos;

    TelegramWebhookRegistrar(AppProperties props) {
        this.cfg = props.telegram();
        this.bancos = props.pluggy() != null && props.pluggy().configurado();
        this.http = RestClient.builder().baseUrl("https://api.telegram.org").build();
    }

    @EventListener(ApplicationReadyEvent.class)
    void register() {
        if (!StringUtils.hasText(cfg.botToken()) || !StringUtils.hasText(cfg.webhookUrl())) {
            log.info("Registro automático do webhook do Telegram desativado (TELEGRAM_BOT_TOKEN/TELEGRAM_WEBHOOK_URL vazios).");
            return;
        }
        if (!StringUtils.hasText(cfg.webhookSecret()) || !SECRET_FORMAT.matcher(cfg.webhookSecret()).matches()) {
            log.error("TELEGRAM_WEBHOOK_SECRET ausente ou inválido (use só A-Z, a-z, 0-9, _ e -). Webhook não registrado.");
            return;
        }
        try {
            call("setWebhook", Map.of(
                    "url", cfg.webhookUrl(),
                    "secret_token", cfg.webhookSecret(),
                    "allowed_updates", List.of("message"),
                    "drop_pending_updates", false));
            // sem conexão com bancos, /sincronizar não aparece no menu do Telegram
            call("setMyCommands", Map.of("commands", bancos ? COMMANDS
                    : COMMANDS.stream().filter(c -> !"sincronizar".equals(c.get("command"))).toList()));
            log.info("Webhook do Telegram registrado em {}", cfg.webhookUrl());
        } catch (RuntimeException e) {
            // a mensagem do RestClient pode conter a URL com o token: não a propagamos
            log.error("Falha ao registrar o webhook do Telegram ({}).", e.getClass().getSimpleName());
        }
    }

    private void call(String method, Map<String, Object> body) {
        http.post()
                .uri("/bot{token}/{method}", cfg.botToken(), method)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .toBodilessEntity();
    }
}
