package com.cofrinhofinance.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Todo dia de madrugada, apaga sessões e códigos vencidos há mais de 30 dias. */
@Component
class LimpezaDeSessoes {

    private static final Logger log = LoggerFactory.getLogger(LimpezaDeSessoes.class);
    private static final Duration GUARDAR_POR = Duration.ofDays(30);

    private final SessaoRepository sessoes;
    private final CodigoEmailRepository codigos;
    private final Clock clock;

    LimpezaDeSessoes(SessaoRepository sessoes, CodigoEmailRepository codigos, Clock clock) {
        this.sessoes = sessoes;
        this.codigos = codigos;
        this.clock = clock;
    }

    @Scheduled(cron = "0 15 4 * * *", zone = "${app.timezone:America/Sao_Paulo}")
    @Transactional
    public void limpar() {
        Instant limite = clock.instant().minus(GUARDAR_POR);
        int s = sessoes.apagarAntigas(limite);
        int c = codigos.apagarAntigos(limite);
        if (s + c > 0) {
            log.info("Limpeza: {} sessões e {} códigos antigos apagados.", s, c);
        }
    }
}
