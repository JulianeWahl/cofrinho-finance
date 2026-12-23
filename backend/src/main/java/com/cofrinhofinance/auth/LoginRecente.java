package com.cofrinhofinance.auth;

import java.time.Clock;
import java.time.Duration;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.common.ReautenticacaoNecessariaException;

/**
 * Ações sensíveis do admin pedem que a pessoa tenha provado quem é há pouco (login, ou a senha
 * de novo, nos últimos 15 minutos). Senão, 403 com o código REAUTH e a tela pede a senha.
 */
@Service
public class LoginRecente {

    public static final Duration JANELA = Duration.ofMinutes(15);

    private final SessaoRepository sessoes;
    private final Clock clock;

    LoginRecente(SessaoRepository sessoes, Clock clock) {
        this.sessoes = sessoes;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public void exigir(Jwt jwt) {
        String sid = jwt == null ? null : jwt.getClaimAsString(TokenService.SESSAO);
        boolean recente = sid != null && sessoes.findByTokenHash(Segredos.sha256(sid))
                .map(s -> !s.getConfirmadaEm().plus(JANELA).isBefore(clock.instant()))
                .orElse(false);
        if (!recente) {
            throw new ReautenticacaoNecessariaException();
        }
    }

    /** A pessoa acabou de provar quem é: vale por mais 15 minutos nesta sessão. */
    @Transactional
    void confirmar(String sid) {
        if (sid != null) {
            sessoes.findByTokenHash(Segredos.sha256(sid)).ifPresent(s -> s.confirmar(clock.instant()));
        }
    }
}
