package com.moneyflow.owner;

import java.util.Locale;

import org.springframework.stereotype.Component;

import com.moneyflow.config.AppProperties;

/**
 * PROVISÓRIO (etapa 2): sem autenticação ainda, toda requisição age como o usuário
 * inicial (ADMIN_EMAIL). Na etapa 3 é substituído pelo owner extraído do JWT.
 */
@Component
class AdminCurrentOwner implements CurrentOwner {

    private final OwnerRepository owners;
    private final String adminEmail;

    AdminCurrentOwner(OwnerRepository owners, AppProperties props) {
        this.owners = owners;
        String email = props.admin().email();
        this.adminEmail = email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }

    @Override
    public Long id() {
        return owners.findByEmail(adminEmail)
                .map(Owner::getId)
                .orElseThrow(() -> new IllegalStateException("Usuário inicial não encontrado; defina ADMIN_EMAIL/ADMIN_PASSWORD."));
    }
}
