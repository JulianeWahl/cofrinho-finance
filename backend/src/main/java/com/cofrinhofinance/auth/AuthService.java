package com.cofrinhofinance.auth;

import java.time.Clock;
import java.time.Instant;
import java.util.Locale;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.auth.CodigoEmail.Finalidade;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;

@Service
class AuthService {

    private final OwnerRepository owners;
    private final PasswordEncoder encoder;
    private final TokenService tokens;
    private final SessaoService sessoes;
    private final Codigos codigos;
    private final LoginAttemptLimiter limiter;
    private final Clock clock;
    /** Hash descartável: e-mail inexistente custa o mesmo BCrypt que um existente (evita enumeração por tempo). */
    private final String dummyHash;

    AuthService(OwnerRepository owners, PasswordEncoder encoder, TokenService tokens, SessaoService sessoes,
                Codigos codigos, LoginAttemptLimiter limiter, Clock clock) {
        this.owners = owners;
        this.encoder = encoder;
        this.tokens = tokens;
        this.sessoes = sessoes;
        this.codigos = codigos;
        this.limiter = limiter;
        this.clock = clock;
        this.dummyHash = encoder.encode("dummy-password-for-timing");
    }

    static String normalizar(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    /** E-mail ainda não confirmado: com a senha certa, manda um código novo e responde 403. */
    @Transactional(noRollbackFor = EmailNaoConfirmadoException.class)
    LoginResponse login(LoginRequest req, String ip, String aparelho) {
        String email = normalizar(req.email());
        String chaveIp = LoginAttemptLimiter.ip(ip);
        limiter.check(chaveIp, LoginAttemptLimiter.MAX_POR_IP);
        limiter.check(email);

        Owner owner = owners.findByEmail(email).orElse(null);
        // conta só do Google (sem senha) responde como senha errada, com o mesmo custo
        boolean temSenha = owner != null && owner.temSenha();
        boolean ok = encoder.matches(req.senha(), temSenha ? owner.getSenhaHash() : dummyHash) && temSenha;
        if (!ok) {
            limiter.recordFailure(email);
            limiter.recordFailure(chaveIp);
            throw new InvalidCredentialsException();
        }
        limiter.reset(email);
        if (!owner.isEmailConfirmado()) {
            codigos.enviar(owner, Finalidade.CONFIRMAR_EMAIL);
            throw new EmailNaoConfirmadoException();
        }
        return entrar(owner, aparelho);
    }

    /** Abre uma sessão e emite o JWT dela. Chamado dentro da transação de quem autenticou. */
    LoginResponse entrar(Owner owner, String aparelho) {
        Instant agora = clock.instant();
        Instant expira = agora.plus(tokens.validade());
        String sid = sessoes.abrir(owner.getId(), aparelho, expira);
        return new LoginResponse(tokens.issue(owner, sid, agora, expira), "Bearer", expira, OwnerResponse.of(owner));
    }

    void logout(String sid) {
        sessoes.encerrar(sid);
    }

    @Transactional
    OwnerResponse rename(Long ownerId, String nome) {
        Owner o = owners.findById(ownerId).orElseThrow(() -> new NotFoundException("Usuário não encontrado."));
        o.setNome(nome.trim());
        return OwnerResponse.of(o);
    }

    /** Troca o gatinho do avatar (1 a 10; o controller já validou). */
    @Transactional
    OwnerResponse trocarAvatar(Long ownerId, int avatar) {
        Owner o = owners.findById(ownerId).orElseThrow(() -> new NotFoundException("Usuário não encontrado."));
        o.setAvatar(avatar);
        return OwnerResponse.of(o);
    }

    /** O tour de boas-vindas foi visto (ou pulado): não aparece mais. */
    @Transactional
    OwnerResponse verTour(Long ownerId) {
        Owner o = owners.findById(ownerId).orElseThrow(() -> new NotFoundException("Usuário não encontrado."));
        o.verTour(clock.instant());
        return OwnerResponse.of(o);
    }

    @Transactional(readOnly = true)
    OwnerResponse me(Long ownerId) {
        return owners.findById(ownerId).map(OwnerResponse::of)
                .orElseThrow(() -> new NotFoundException("Usuário não encontrado."));
    }
}
