package com.cofrinhofinance.telegram;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Lembra os update_id já processados. O Telegram reenvia um update se o webhook
 * demorar ou falhar; sem isso, um gasto poderia ser lançado duas vezes. Fica no banco
 * (tabela telegram_update), então vale também depois de o servidor reiniciar ou acordar;
 * a memória só evita ir ao banco para um reenvio imediato.
 */
@Component
class RecentUpdates {

    private static final int CAPACITY = 1000;

    private final JdbcTemplate jdbc;
    private final Map<Long, Boolean> seen = new LinkedHashMap<>(16, 0.75f, false) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<Long, Boolean> eldest) {
            return size() > CAPACITY;
        }
    };

    RecentUpdates(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** true na primeira vez que o id aparece; false se for repetido. */
    boolean firstTime(Long updateId) {
        if (updateId == null) {
            return true;
        }
        synchronized (seen) {
            if (seen.putIfAbsent(updateId, Boolean.TRUE) != null) {
                return false;
            }
        }
        int novas = jdbc.update("INSERT INTO telegram_update (update_id) VALUES (?) ON CONFLICT DO NOTHING", updateId);
        if (ThreadLocalRandom.current().nextInt(200) == 0) {
            jdbc.update("DELETE FROM telegram_update WHERE recebido_em < now() - interval '7 days'");
        }
        return novas == 1;
    }
}
