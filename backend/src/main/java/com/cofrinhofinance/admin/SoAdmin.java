package com.cofrinhofinance.admin;

import java.util.function.Supplier;

import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.authorization.AuthorizationResult;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;
import org.springframework.stereotype.Component;

import com.cofrinhofinance.owner.OwnerRepository;

/**
 * A trava de /api/admin/**: lê o papel no BANCO a cada pedido (não confia no token), então
 * rebaixar ou desativar alguém vale na hora. Quem não é admin (ou está desativado) leva 403;
 * sem login, 401. Toda rota nova debaixo de /api/admin já nasce protegida.
 */
@Component
public class SoAdmin implements AuthorizationManager<RequestAuthorizationContext> {

    private final OwnerRepository owners;

    SoAdmin(OwnerRepository owners) {
        this.owners = owners;
    }

    @Override
    public AuthorizationResult authorize(Supplier<? extends Authentication> autenticacao, RequestAuthorizationContext ctx) {
        Authentication a = autenticacao.get();
        if (a == null || !a.isAuthenticated() || !(a.getPrincipal() instanceof Jwt jwt)) {
            return new AuthorizationDecision(false);
        }
        Long id;
        try {
            id = Long.valueOf(jwt.getSubject());
        } catch (NumberFormatException | NullPointerException e) {
            return new AuthorizationDecision(false);
        }
        boolean admin = owners.findById(id).filter(o -> o.isAdmin() && !o.isDesativado()).isPresent();
        return new AuthorizationDecision(admin);
    }
}
