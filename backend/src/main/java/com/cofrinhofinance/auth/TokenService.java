package com.cofrinhofinance.auth;

import java.time.Clock;
import java.time.Instant;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

import com.cofrinhofinance.config.AppProperties;
import com.cofrinhofinance.owner.Owner;

/** Emite JWTs HS256 com sub = id do owner. */
@Service
class TokenService {

    private final JwtEncoder encoder;
    private final AppProperties.Jwt cfg;
    private final Clock clock;

    TokenService(JwtEncoder encoder, AppProperties props, Clock clock) {
        this.encoder = encoder;
        this.cfg = props.jwt();
        this.clock = clock;
    }

    IssuedToken issue(Owner owner) {
        Instant now = clock.instant();
        Instant expiresAt = now.plus(cfg.expiration());
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(cfg.issuer())
                .subject(owner.getId().toString())
                .issuedAt(now)
                .expiresAt(expiresAt)
                .claim("email", owner.getEmail())
                .claim("name", owner.getNome())
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new IssuedToken(token, expiresAt);
    }

    record IssuedToken(String value, Instant expiresAt) {
    }
}
