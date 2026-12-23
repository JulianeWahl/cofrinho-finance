package com.cofrinhofinance.auth;

import java.time.Duration;
import java.time.Instant;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

import com.cofrinhofinance.config.AppProperties;
import com.cofrinhofinance.owner.Owner;

/** Emite JWTs HS256 com sub = id do owner e sid = identificador da sessão. */
@Service
class TokenService {

    /** Claim com o identificador da sessão; sem ela (ou com a sessão encerrada) o token é recusado. */
    static final String SESSAO = "sid";

    private final JwtEncoder encoder;
    private final AppProperties.Jwt cfg;

    TokenService(JwtEncoder encoder, AppProperties props) {
        this.encoder = encoder;
        this.cfg = props.jwt();
    }

    Duration validade() {
        return cfg.expiration();
    }

    String issue(Owner owner, String sid, Instant issuedAt, Instant expiresAt) {
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(cfg.issuer())
                .subject(owner.getId().toString())
                .issuedAt(issuedAt)
                .expiresAt(expiresAt)
                .claim("email", owner.getEmail())
                .claim(SESSAO, sid)
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
