package com.cofrinhofinance.config;

import java.time.Duration;
import java.time.ZoneId;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Configurações próprias da aplicação (prefixo {@code app}).
 * Os valores vêm de variáveis de ambiente — veja application.yml e .env.example.
 */
@ConfigurationProperties("app")
public record AppProperties(
        @DefaultValue("America/Sao_Paulo") ZoneId timezone,
        @DefaultValue Admin admin,
        @DefaultValue Jwt jwt,
        @DefaultValue Cors cors,
        @DefaultValue Telegram telegram,
        @DefaultValue Pluggy pluggy,
        @DefaultValue Mail mail,
        @DefaultValue("ABERTO") ModoCadastro cadastro,
        @DefaultValue("http://localhost:5173") String url,
        @DefaultValue Google google,
        @DefaultValue List<String> proxiesConfiaveis) {

    /**
     * Entrar com Google: o ID do cliente OAuth (termina em .apps.googleusercontent.com).
     * Vazio = o botão não aparece. O segredo do cliente não é usado.
     */
    public record Google(String clientId) {

        public boolean configurado() {
            return clientId != null && !clientId.isBlank();
        }
    }

    /** Quem pode criar conta: qualquer pessoa, só quem tem convite, ou ninguém. */
    public enum ModoCadastro { ABERTO, CONVITE, FECHADO }

    /**
     * SMTP para os códigos por e-mail (no Gmail: smtp.gmail.com, porta 587, senha de app).
     * Sem host, os e-mails não saem e o código aparece no log (só para desenvolvimento).
     */
    public record Mail(String host, @DefaultValue("587") int port, String username, String password, String from) {

        public boolean configurado() {
            return host != null && !host.isBlank();
        }
    }

    /**
     * Open Finance pela Pluggy (opcional). Sem clientId/clientSecret, a conexão
     * com bancos fica desligada e o resto do app funciona normalmente.
     *
     * @param includeSandbox mostra o banco de testes "Pluggy Bank" no widget
     */
    public record Pluggy(String clientId, String clientSecret,
                         @DefaultValue("https://api.pluggy.ai") String baseUrl,
                         @DefaultValue("true") boolean includeSandbox) {

        public boolean configurado() {
            return clientId != null && !clientId.isBlank() && clientSecret != null && !clientSecret.isBlank();
        }
    }

    /**
     * Bot do Telegram. Sem webhookSecret o webhook recusa tudo.
     * Com botToken + webhookUrl, o webhook e o menu de comandos são registrados no boot.
     *
     * @param botUsername usuário do bot (sem @), para o botão "Abrir no Telegram" (t.me/usuario)
     */
    public record Telegram(String botToken, String webhookSecret, String webhookUrl, String botUsername) {
    }

    /** Usuário inicial, criado/atualizado no boot a partir do ambiente. */
    public record Admin(String name, String email, String password, Long telegramChatId) {
    }

    /** JWT assinado com HMAC-SHA256. O segredo precisa ter pelo menos 32 bytes. */
    public record Jwt(String secret,
                      @DefaultValue("720m") Duration expiration,
                      @DefaultValue("cofrinho-finance") String issuer) {
    }

    /** Origens do frontend autorizadas a chamar a API pelo navegador. */
    public record Cors(@DefaultValue("http://localhost:5173") List<String> allowedOrigins) {
    }
}
