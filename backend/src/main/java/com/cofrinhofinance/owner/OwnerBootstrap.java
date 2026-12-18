package com.cofrinhofinance.owner;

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
 * Garante que o usuário inicial exista, usando ADMIN_* e TELEGRAM_CHAT_ID do ambiente.
 * O ambiente é a fonte da verdade: mudar ADMIN_PASSWORD e reiniciar troca a senha.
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
            if (!hasPassword) {
                log.warn("ADMIN_PASSWORD vazio: usuário inicial {} não será criado.", email);
                return;
            }
            String nome = StringUtils.hasText(admin.name()) ? admin.name().trim() : email;
            owner = owners.save(new Owner(nome, email, encoder.encode(admin.password())));
            log.info("Usuário inicial {} criado.", email);
            categorias.criarPadrao(owner.getId());
        } else if (hasPassword && !encoder.matches(admin.password(), owner.getSenhaHash())) {
            owner.setSenhaHash(encoder.encode(admin.password()));
            log.info("Senha do usuário {} atualizada a partir de ADMIN_PASSWORD.", email);
        }

        if (admin.telegramChatId() != null && !Objects.equals(admin.telegramChatId(), owner.getTelegramChatId())) {
            owner.setTelegramChatId(admin.telegramChatId());
            log.info("telegram_chat_id do usuário {} atualizado.", email);
        }
    }
}
