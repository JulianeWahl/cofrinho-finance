package com.cofrinhofinance.telegram;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

/**
 * Freio contra chutar códigos de vínculo pelo bot: no máximo 5 códigos errados por chat
 * a cada 15 minutos, e 30 no total (somando todos os chats) a cada 10 minutos.
 * Em memória, como o limite do login.
 */
@Component
class TentativasDeVinculo {

    static final int MAX_POR_CHAT = 5;
    static final Duration JANELA_DO_CHAT = Duration.ofMinutes(15);
    static final int MAX_NO_TOTAL = 30;
    static final Duration JANELA_TOTAL = Duration.ofMinutes(10);
    private static final int MAX_CHATS = 10_000;

    private final Map<Long, Deque<Instant>> porChat = new ConcurrentHashMap<>();
    private final Deque<Instant> total = new ArrayDeque<>();
    private final Clock clock;

    TentativasDeVinculo(Clock clock) {
        this.clock = clock;
    }

    boolean bloqueado(long chatId) {
        Instant agora = clock.instant();
        synchronized (total) {
            podar(total, agora.minus(JANELA_TOTAL));
            if (total.size() >= MAX_NO_TOTAL) {
                return true;
            }
        }
        Deque<Instant> d = porChat.get(chatId);
        if (d == null) {
            return false;
        }
        synchronized (d) {
            podar(d, agora.minus(JANELA_DO_CHAT));
            return d.size() >= MAX_POR_CHAT;
        }
    }

    void errou(long chatId) {
        Instant agora = clock.instant();
        synchronized (total) {
            total.addLast(agora);
        }
        if (porChat.size() >= MAX_CHATS) {
            porChat.clear();
        }
        Deque<Instant> d = porChat.computeIfAbsent(chatId, k -> new ArrayDeque<>());
        synchronized (d) {
            d.addLast(agora);
        }
    }

    /** Para os testes. */
    void zerar() {
        porChat.clear();
        synchronized (total) {
            total.clear();
        }
    }

    private static void podar(Deque<Instant> d, Instant limite) {
        while (!d.isEmpty() && !d.peekFirst().isAfter(limite)) {
            d.pollFirst();
        }
    }
}
