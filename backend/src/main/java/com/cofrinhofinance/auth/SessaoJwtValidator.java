package com.cofrinhofinance.auth;

import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

/** Além de assinatura e validade, o token precisa apontar para uma sessão ainda aberta. */
@Component
public class SessaoJwtValidator implements OAuth2TokenValidator<Jwt> {

    private static final OAuth2Error ENCERRADA =
            new OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN, "Sessão encerrada. Entre de novo.", null);

    private final SessaoService sessoes;

    SessaoJwtValidator(SessaoService sessoes) {
        this.sessoes = sessoes;
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt jwt) {
        Long ownerId;
        try {
            ownerId = Long.valueOf(jwt.getSubject());
        } catch (NumberFormatException | NullPointerException e) {
            return OAuth2TokenValidatorResult.failure(ENCERRADA);
        }
        return sessoes.ativa(jwt.getClaimAsString(TokenService.SESSAO), ownerId)
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(ENCERRADA);
    }
}
