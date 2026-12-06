package com.moneyflow.config;

import java.time.ZoneId;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Configurações próprias da aplicação (prefixo {@code app}).
 * Os valores vêm de variáveis de ambiente — veja application.yml e .env.example.
 */
@ConfigurationProperties("app")
public record AppProperties(
        @DefaultValue("America/Sao_Paulo") ZoneId timezone,
        @DefaultValue Admin admin) {

    /** Usuário inicial, criado/atualizado no boot a partir do ambiente. */
    public record Admin(String name, String email, String password, Long telegramChatId) {
    }
}
