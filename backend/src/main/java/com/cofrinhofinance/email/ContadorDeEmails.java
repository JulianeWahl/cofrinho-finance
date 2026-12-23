package com.cofrinhofinance.email;

import java.time.Clock;
import java.time.LocalDate;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Quantos e-mails saíram por dia (só o número), para o Admin acompanhar o limite do provedor. */
@Component
public class ContadorDeEmails {

    private final JdbcTemplate jdbc;
    private final Clock clock;

    ContadorDeEmails(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    void contar() {
        jdbc.update("""
                INSERT INTO email_enviado (dia, total) VALUES (?, 1)
                ON CONFLICT (dia) DO UPDATE SET total = email_enviado.total + 1""", LocalDate.now(clock));
    }

    public int hoje() {
        Integer n = jdbc.query("SELECT total FROM email_enviado WHERE dia = ?",
                rs -> rs.next() ? rs.getInt(1) : 0, LocalDate.now(clock));
        return n == null ? 0 : n;
    }
}
