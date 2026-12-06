package com.cofrinhofinance.auth;

import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

import com.cofrinhofinance.owner.CurrentOwner;

/** O owner da requisição é o "sub" do JWT já validado pelo Spring Security. */
@Component
class JwtCurrentOwner implements CurrentOwner {

    @Override
    public Long id() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof Jwt jwt) {
            return Long.valueOf(jwt.getSubject());
        }
        throw new AuthenticationCredentialsNotFoundException("Requisição sem JWT.");
    }
}
