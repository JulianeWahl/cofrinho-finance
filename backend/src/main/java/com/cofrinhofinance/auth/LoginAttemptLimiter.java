package com.cofrinhofinance.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

/**
 * Proteção simples contra força bruta: após {@value #MAX_FAILURES} falhas de login
 * para o mesmo e-mail dentro da janela, novas tentativas são bloqueadas até a janela passar.
 * Em memória (uma instância do backend), o que basta para um app pessoal.
 */
@Component
class LoginAttemptLimiter {

    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);
    private static final int MAX_TRACKED_KEYS = 10_000;

    private final Map<String, Deque<Instant>> failures = new ConcurrentHashMap<>();
    private final Clock clock;

    LoginAttemptLimiter(Clock clock) {
        this.clock = clock;
    }

    /** Lança {@link TooManyLoginAttemptsException} se a chave estiver bloqueada. */
    void check(String key) {
        Deque<Instant> attempts = failures.get(key);
        if (attempts == null) {
            return;
        }
        synchronized (attempts) {
            prune(attempts);
            if (attempts.size() >= MAX_FAILURES) {
                Duration retryAfter = Duration.between(clock.instant(), attempts.peekFirst().plus(WINDOW));
                throw new TooManyLoginAttemptsException(retryAfter.isNegative() ? Duration.ZERO : retryAfter);
            }
        }
    }

    void recordFailure(String key) {
        if (failures.size() >= MAX_TRACKED_KEYS) {
            failures.values().removeIf(d -> {
                synchronized (d) {
                    prune(d);
                    return d.isEmpty();
                }
            });
        }
        Deque<Instant> attempts = failures.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (attempts) {
            prune(attempts);
            attempts.addLast(clock.instant());
        }
    }

    void reset(String key) {
        failures.remove(key);
    }

    private void prune(Deque<Instant> attempts) {
        Instant limit = clock.instant().minus(WINDOW);
        while (!attempts.isEmpty() && !attempts.peekFirst().isAfter(limit)) {
            attempts.pollFirst();
        }
    }
}
