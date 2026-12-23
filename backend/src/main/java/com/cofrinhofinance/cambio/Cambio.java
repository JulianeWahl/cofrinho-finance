package com.cofrinhofinance.cambio;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.EnumMap;
import java.util.Map;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.patrimonio.Indices;

/**
 * A cotação do app inteiro: uma fonte só, para o mesmo valor nunca sair diferente em
 * telas diferentes. Vale a PTAX de venda do Banco Central (euro e dólar); se ela não
 * está disponível, todas as moedas passam para a referência do Banco Central Europeu.
 */
@Component
public class Cambio {

    private static final Logger log = LoggerFactory.getLogger(Cambio.class);
    static final Duration CACHE_DA_RESERVA = Duration.ofHours(6);

    public enum Fonte {
        PTAX, BCE
    }

    /**
     * @param reaisPor reais por unidade de cada moeda (BRL é 1); moeda sem cotação fica de fora
     * @param data     data da cotação (a mais antiga entre as moedas)
     */
    public record Cotacoes(Fonte fonte, LocalDate data, Map<Moeda, BigDecimal> reaisPor) {

        public Optional<BigDecimal> taxa(Moeda moeda) {
            return Optional.ofNullable(reaisPor.get(moeda));
        }

        /** O valor convertido para reais; sem cotação: vazio. */
        public Optional<BigDecimal> emReais(BigDecimal valor, Moeda moeda) {
            return taxa(moeda).map(t -> moeda == Moeda.BRL ? valor : valor.multiply(t).setScale(2, RoundingMode.HALF_UP));
        }
    }

    private final Indices indices;
    private final BceApi bce;
    private final Clock clock;
    private volatile BceApi.Taxas reserva;
    private volatile Instant reservaEm;

    Cambio(Indices indices, BceApi bce, Clock clock) {
        this.indices = indices;
        this.bce = bce;
        this.clock = clock;
    }

    public Cotacoes atuais() {
        LocalDate hoje = LocalDate.now(clock);
        Map<Moeda, BigDecimal> ptax = new EnumMap<>(Moeda.class);
        LocalDate data = hoje;
        for (Moeda m : Moeda.values()) {
            Optional<Indices.Cotacao> c = indices.cotacao(m, hoje);
            if (c.isPresent()) {
                ptax.put(m, c.get().valor());
                if (c.get().data().isBefore(data)) {
                    data = c.get().data();
                }
            }
        }
        if (ptax.size() == Moeda.values().length) {
            return new Cotacoes(Fonte.PTAX, data, ptax);
        }
        Optional<BceApi.Taxas> r = reserva();
        if (r.isPresent()) {
            Map<Moeda, BigDecimal> m = new EnumMap<>(r.get().reaisPor());
            m.put(Moeda.BRL, BigDecimal.ONE);
            return new Cotacoes(Fonte.BCE, r.get().data(), m);
        }
        return new Cotacoes(Fonte.PTAX, data, ptax); // o que deu: moedas sem cotação ficam sem conversão
    }

    /** Para os testes: a próxima falta de PTAX busca o BCE de novo. */
    void esquecerReserva() {
        reserva = null;
        reservaEm = null;
    }

    private Optional<BceApi.Taxas> reserva() {
        Instant agora = Instant.now(clock);
        if (reserva != null && reservaEm.isAfter(agora.minus(CACHE_DA_RESERVA))) {
            return Optional.of(reserva);
        }
        try {
            reserva = bce.atuais();
            reservaEm = agora;
            return Optional.of(reserva);
        } catch (RuntimeException e) {
            log.warn("PTAX e BCE indisponíveis ({}); moedas sem cotação ficam sem conversão.", e.getClass().getSimpleName());
            return Optional.ofNullable(reserva);
        }
    }
}
