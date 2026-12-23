package com.cofrinhofinance.common;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

/**
 * Limite de pedidos por chave numa janela de tempo (ex.: importações por usuário,
 * mensagens por conversa do bot). Em memória, como o limitador de login: basta para
 * uma instância do backend.
 */
@Component
public class LimiteDeUso {

    private static final int MAX_CHAVES = 10_000;

    private final Map<String, Deque<Instant>> usos = new ConcurrentHashMap<>();
    private final Clock clock;

    public LimiteDeUso(Clock clock) {
        this.clock = clock;
    }

    /** Conta um uso; acima de {@code max} na janela, lança {@link MuitosPedidosException} (HTTP 429). */
    public void usar(String chave, int max, Duration janela, String mensagem) {
        Duration espera = tentar(chave, max, janela);
        if (espera != null) {
            throw new MuitosPedidosException(mensagem, espera);
        }
    }

    /** Conta um uso; null = liberado, senão quanto falta para liberar. */
    public Duration tentar(String chave, int max, Duration janela) {
        if (usos.size() >= MAX_CHAVES) {
            usos.values().removeIf(d -> {
                synchronized (d) {
                    podar(d, janela);
                    return d.isEmpty();
                }
            });
        }
        Deque<Instant> d = usos.computeIfAbsent(chave, k -> new ArrayDeque<>());
        synchronized (d) {
            podar(d, janela);
            Instant agora = clock.instant();
            if (d.size() >= max) {
                Duration falta = Duration.between(agora, d.peekFirst().plus(janela));
                return falta.isNegative() ? Duration.ZERO : falta;
            }
            d.addLast(agora);
            return null;
        }
    }

    /** Só para testes. */
    public void limparTudo() {
        usos.clear();
    }

    private void podar(Deque<Instant> d, Duration janela) {
        Instant limite = clock.instant().minus(janela);
        while (!d.isEmpty() && !d.peekFirst().isAfter(limite)) {
            d.pollFirst();
        }
    }

    /** Pedidos demais em pouco tempo (HTTP 429, com Retry-After). */
    public static class MuitosPedidosException extends RuntimeException {

        private final Duration espera;

        public MuitosPedidosException(String mensagem, Duration espera) {
            super(mensagem);
            this.espera = espera;
        }

        public Duration getEspera() {
            return espera;
        }
    }
}
