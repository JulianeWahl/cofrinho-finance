package com.cofrinhofinance.openfinance;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.cofrinhofinance.config.AppProperties;

/**
 * Sincroniza todas as conexões bancárias uma vez por dia (padrão: 6h30), se a Pluggy
 * estiver configurada. Uma conexão com erro não impede as outras.
 */
@Component
class OpenFinanceScheduler {

    private static final Logger log = LoggerFactory.getLogger(OpenFinanceScheduler.class);

    private final OpenFinanceService service;
    private final BankConnectionRepository conexoes;
    private final AppProperties.Pluggy config;

    OpenFinanceScheduler(OpenFinanceService service, BankConnectionRepository conexoes, AppProperties props) {
        this.service = service;
        this.conexoes = conexoes;
        this.config = props.pluggy();
    }

    @Scheduled(cron = "${app.pluggy.sync-cron:0 30 6 * * *}", zone = "${app.timezone:America/Sao_Paulo}")
    void sincronizarTudo() {
        if (!config.configurado()) {
            return;
        }
        for (Object[] par : conexoes.idsEOwners()) {
            Long conexaoId = (Long) par[0];
            Long ownerId = (Long) par[1];
            try {
                OpenFinanceService.Sincronizacao r = service.sincronizar(ownerId, conexaoId);
                log.info("Sincronização diária da conexão {}: {} {}.", conexaoId, r.importadas(),
                        r.importadas() == 1 ? "lançamento novo" : "lançamentos novos");
            } catch (RuntimeException e) {
                log.warn("Sincronização diária da conexão {} falhou: {}", conexaoId, e.getMessage());
            }
        }
    }
}
