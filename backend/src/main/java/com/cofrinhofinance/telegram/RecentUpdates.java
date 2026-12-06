package com.cofrinhofinance.telegram;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.stereotype.Component;

/**
 * Lembra os últimos update_id processados. O Telegram reenvia um update se o webhook
 * demorar/falhar; sem isso, um gasto poderia ser lançado duas vezes.
 */
@Component
class RecentUpdates {

    private static final int CAPACITY = 1000;

    private final Map<Long, Boolean> seen = new LinkedHashMap<>(16, 0.75f, false) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<Long, Boolean> eldest) {
            return size() > CAPACITY;
        }
    };

    /** true na primeira vez que o id aparece; false se for repetido. */
    synchronized boolean firstTime(Long updateId) {
        if (updateId == null) {
            return true;
        }
        return seen.putIfAbsent(updateId, Boolean.TRUE) == null;
    }
}
