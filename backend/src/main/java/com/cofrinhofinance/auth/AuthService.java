package com.cofrinhofinance.auth;

import java.util.Locale;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;

@Service
class AuthService {

    private final OwnerRepository owners;
    private final PasswordEncoder encoder;
    private final TokenService tokens;
    private final LoginAttemptLimiter limiter;
    /** Hash descartável: e-mail inexistente custa o mesmo BCrypt que um existente (evita enumeração por tempo). */
    private final String dummyHash;

    AuthService(OwnerRepository owners, PasswordEncoder encoder, TokenService tokens, LoginAttemptLimiter limiter) {
        this.owners = owners;
        this.encoder = encoder;
        this.tokens = tokens;
        this.limiter = limiter;
        this.dummyHash = encoder.encode("dummy-password-for-timing");
    }

    @Transactional(readOnly = true)
    LoginResponse login(LoginRequest req) {
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        limiter.check(email);

        Owner owner = owners.findByEmail(email).orElse(null);
        boolean ok = encoder.matches(req.senha(), owner == null ? dummyHash : owner.getSenhaHash());
        if (owner == null || !ok) {
            limiter.recordFailure(email);
            throw new InvalidCredentialsException();
        }

        limiter.reset(email);
        TokenService.IssuedToken token = tokens.issue(owner);
        return new LoginResponse(token.value(), "Bearer", token.expiresAt(), OwnerResponse.of(owner));
    }

    @Transactional
    OwnerResponse rename(Long ownerId, String nome) {
        Owner o = owners.findById(ownerId).orElseThrow(() -> new NotFoundException("Usuário não encontrado."));
        o.setNome(nome.trim());
        return OwnerResponse.of(o);
    }

    @Transactional(readOnly = true)
    OwnerResponse me(Long ownerId) {
        return owners.findById(ownerId).map(OwnerResponse::of)
                .orElseThrow(() -> new NotFoundException("Usuário não encontrado."));
    }
}
