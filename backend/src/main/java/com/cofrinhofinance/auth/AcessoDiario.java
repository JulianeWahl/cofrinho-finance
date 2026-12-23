package com.cofrinhofinance.auth;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Anota "esta pessoa usou o app hoje" (só o dia: sem hora, sem IP, sem o que fez). É o que
 * define "ativo" nas métricas do Admin. Escreve no máximo uma vez por pessoa por dia.
 */
@Component
class AcessoDiario {

    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final Map<Long, LocalDate> jaAnotado = new ConcurrentHashMap<>();

    AcessoDiario(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    void anotar(Long ownerId) {
        LocalDate hoje = LocalDate.now(clock);
        if (hoje.equals(jaAnotado.get(ownerId))) {
            return;
        }
        jdbc.update("INSERT INTO acesso_diario (owner_id, dia) VALUES (?, ?) ON CONFLICT DO NOTHING", ownerId, hoje);
        jaAnotado.put(ownerId, hoje);
    }

    /** Para testes que apagam o banco no meio do dia. */
    void esquecer() {
        jaAnotado.clear();
    }
}
