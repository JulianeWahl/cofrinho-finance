package com.cofrinhofinance.owner;

import java.time.Instant;
import java.util.Locale;
import java.util.Objects;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import com.cofrinhofinance.category.CategoryService;
import com.cofrinhofinance.config.AppProperties;

/**
 * Cria o primeiro usuário (admin, e-mail já confirmado) a partir de ADMIN_* quando o banco
 * ainda não tem ninguém. Depois disso o .env não mexe mais em nome nem senha: eles são
 * trocados pelo app. O TELEGRAM_CHAT_ID continua valendo para esse usuário.
 */
@Component
class OwnerBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(OwnerBootstrap.class);

    private final OwnerRepository owners;
    private final PasswordEncoder encoder;
    private final AppProperties.Admin admin;
    private final CategoryService categorias;

    OwnerBootstrap(OwnerRepository owners, PasswordEncoder encoder, AppProperties props, CategoryService categorias) {
        this.owners = owners;
        this.encoder = encoder;
        this.categorias = categorias;
        this.admin = props.admin();
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!StringUtils.hasText(admin.email())) {
            log.warn("ADMIN_EMAIL não definido: usuário inicial não será criado.");
            return;
        }
        String email = admin.email().trim().toLowerCase(Locale.ROOT);
        boolean hasPassword = StringUtils.hasText(admin.password());

        Owner owner = owners.findByEmail(email).orElse(null);
        if (owner == null) {
            if (owners.count() > 0) {
                log.info("Já existem usuários: ADMIN_EMAIL={} não é criado de novo.", email);
                return;
            }
            if (!hasPassword) {
                log.warn("ADMIN_PASSWORD vazio: usuário inicial {} não será criado.", email);
                return;
            }
            String nome = StringUtils.hasText(admin.name()) ? admin.name().trim() : email;
            owner = new Owner(nome, email, encoder.encode(admin.password()));
            owner.setAdmin(true);
            owner.confirmarEmail(Instant.now());
            owner = owners.save(owner);
            log.info("Usuário inicial {} criado (admin).", email);
            categorias.criarPadrao(owner.getId());
        }

        if (admin.telegramChatId() != null && !Objects.equals(admin.telegramChatId(), owner.getTelegramChatId())) {
            owner.setTelegramChatId(admin.telegramChatId());
            log.info("telegram_chat_id do usuário {} atualizado.", email);
        }
    }
}
