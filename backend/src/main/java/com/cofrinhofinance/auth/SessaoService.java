package com.cofrinhofinance.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Abre, confere e encerra sessões. Cada requisição autenticada passa por {@link #ativa}. */
@Service
class SessaoService {

    /** Grava o "último uso" no máximo a cada 5 minutos, para não escrever no banco a cada requisição. */
    private static final Duration INTERVALO_DO_USO = Duration.ofMinutes(5);

    private final SessaoRepository sessoes;
    private final AcessoDiario acessos;
    private final Clock clock;

    SessaoService(SessaoRepository sessoes, AcessoDiario acessos, Clock clock) {
        this.sessoes = sessoes;
        this.acessos = acessos;
        this.clock = clock;
    }

    /** Cria a sessão e devolve o identificador em claro (só ele vai no JWT). */
    @Transactional
    String abrir(Long ownerId, String aparelho, Instant expiraEm) {
        String sid = Segredos.token();
        String ua = aparelho == null || aparelho.isBlank() ? null : aparelho.strip();
        if (ua != null && ua.length() > 200) {
            ua = ua.substring(0, 200);
        }
        sessoes.save(new Sessao(ownerId, Segredos.sha256(sid), ua, clock.instant(), expiraEm));
        acessos.anotar(ownerId);
        return sid;
    }

    /** A sessão existe, é deste usuário, não foi revogada e não expirou. */
    @Transactional
    boolean ativa(String sid, Long ownerId) {
        if (sid == null || ownerId == null) {
            return false;
        }
        Instant agora = clock.instant();
        Optional<Sessao> s = sessoes.findByTokenHash(Segredos.sha256(sid));
        if (s.isEmpty() || !s.get().getOwnerId().equals(ownerId) || !s.get().ativa(agora)) {
            return false;
        }
        if (s.get().getUltimoUsoEm().plus(INTERVALO_DO_USO).isBefore(agora)) {
            s.get().usada(agora);
        }
        acessos.anotar(ownerId);
        return true;
    }

    @Transactional
    void encerrar(String sid) {
        if (sid != null) {
            sessoes.findByTokenHash(Segredos.sha256(sid)).ifPresent(s -> s.revogar(clock.instant()));
        }
    }

    /** Encerra todas as sessões do usuário, menos a do identificador dado (null = todas). Devolve quantas. */
    @Transactional
    int encerrarOutras(Long ownerId, String sidQueFica) {
        Long exceto = sidQueFica == null ? null
                : sessoes.findByTokenHash(Segredos.sha256(sidQueFica)).map(Sessao::getId).orElse(null);
        return sessoes.revogarDoUsuario(ownerId, exceto, clock.instant());
    }
}
