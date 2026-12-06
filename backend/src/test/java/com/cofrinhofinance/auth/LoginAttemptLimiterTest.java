package com.cofrinhofinance.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;

class LoginAttemptLimiterTest {

    /** Relógio que o teste avança manualmente. */
    static class MutableClock extends Clock {
        Instant now = Instant.parse("2026-12-05T12:00:00Z");
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
        void advance(Duration d) { now = now.plus(d); }
    }

    private final MutableClock clock = new MutableClock();
    private final LoginAttemptLimiter limiter = new LoginAttemptLimiter(clock);

    @Test
    void bloqueiaNaQuintaFalhaELiberaDepoisDaJanela() {
        for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES - 1; i++) {
            limiter.recordFailure("a@x");
        }
        assertThatCode(() -> limiter.check("a@x")).doesNotThrowAnyException();

        limiter.recordFailure("a@x");
        assertThatThrownBy(() -> limiter.check("a@x"))
                .isInstanceOfSatisfying(TooManyLoginAttemptsException.class,
                        e -> assertThat(e.getRetryAfter()).isEqualTo(LoginAttemptLimiter.WINDOW));

        clock.advance(LoginAttemptLimiter.WINDOW.plusSeconds(1));
        assertThatCode(() -> limiter.check("a@x")).doesNotThrowAnyException();
    }

    @Test
    void falhasAntigasSaemDaJanela() {
        for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES - 1; i++) {
            limiter.recordFailure("a@x");
        }
        clock.advance(Duration.ofMinutes(16));
        limiter.recordFailure("a@x");
        assertThatCode(() -> limiter.check("a@x")).doesNotThrowAnyException();
    }

    @Test
    void sucessoZeraContadorEChavesSaoIndependentes() {
        for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES; i++) {
            limiter.recordFailure("a@x");
        }
        assertThatCode(() -> limiter.check("b@x")).doesNotThrowAnyException();

        limiter.reset("a@x");
        assertThatCode(() -> limiter.check("a@x")).doesNotThrowAnyException();
    }
}
