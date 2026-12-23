package com.cofrinhofinance.auth;

import java.util.List;
import java.util.Set;

import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;

import com.cofrinhofinance.config.AppProperties;

/**
 * Confere o token de identidade do Google no próprio backend, sem biblioteca extra (Nimbus,
 * que já vem com o oauth2-resource-server): assinatura pelas chaves públicas do Google
 * (JWKS, em cache), emissor accounts.google.com, destinatário = GOOGLE_CLIENT_ID e validade.
 * O "email_verified" é decidido por quem chama (vem em {@link IdentidadeGoogle}).
 */
@Component
class TokensDoGoogle implements VerificadorGoogle {

    static final String JWKS = "https://www.googleapis.com/oauth2/v3/certs";
    static final Set<String> EMISSORES = Set.of("accounts.google.com", "https://accounts.google.com");

    private final String clientId;
    private volatile JwtDecoder decoder;

    @org.springframework.beans.factory.annotation.Autowired
    TokensDoGoogle(AppProperties props) {
        this.clientId = props.google().clientId();
    }

    /** Para testes: um decoder com outra chave pública. */
    TokensDoGoogle(String clientId, NimbusJwtDecoder decoder) {
        this.clientId = clientId;
        this.decoder = configurar(decoder, clientId);
    }

    @Override
    public IdentidadeGoogle verificar(String credencial) {
        try {
            Jwt jwt = decoder().decode(credencial);
            Object verificado = jwt.getClaims().get("email_verified");
            return new IdentidadeGoogle(jwt.getSubject(), jwt.getClaimAsString("email"), jwt.getClaimAsString("name"),
                    Boolean.TRUE.equals(verificado) || "true".equals(verificado));
        } catch (JwtException | IllegalArgumentException e) {
            throw new TokenGoogleInvalidoException(e.getMessage(), e);
        }
    }

    private JwtDecoder decoder() {
        JwtDecoder d = decoder;
        if (d == null) {
            synchronized (this) {
                if (decoder == null) {
                    decoder = configurar(NimbusJwtDecoder.withJwkSetUri(JWKS).build(), clientId);
                }
                d = decoder;
            }
        }
        return d;
    }

    private static JwtDecoder configurar(NimbusJwtDecoder d, String clientId) {
        OAuth2TokenValidator<Jwt> emissor = jwt -> EMISSORES.contains(String.valueOf(jwt.getClaims().get("iss")))
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "emissor não é o Google", null));
        OAuth2TokenValidator<Jwt> destinatario = jwt -> {
            List<String> aud = jwt.getAudience();
            return clientId != null && !clientId.isBlank() && aud != null && aud.contains(clientId)
                    ? OAuth2TokenValidatorResult.success()
                    : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "token de outro app", null));
        };
        OAuth2TokenValidator<Jwt> comSub = jwt -> jwt.getSubject() != null && jwt.getClaimAsString("email") != null
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "token sem sub ou e-mail", null));
        d.setJwtValidator(new DelegatingOAuth2TokenValidator<>(new JwtTimestampValidator(), emissor, destinatario, comSub));
        return d;
    }
}
