package com.cofrinhofinance.patrimonio;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;

/**
 * Toda noite atualiza a foto do mês de cada pessoa (quanto está investido). A última
 * foto de cada mês é a que fica para a evolução. Abrir a tela Patrimônio também atualiza.
 */
@Component
class FotoMensal {

    private static final Logger log = LoggerFactory.getLogger(FotoMensal.class);

    private final OwnerRepository owners;
    private final PatrimonioService patrimonio;

    FotoMensal(OwnerRepository owners, PatrimonioService patrimonio) {
        this.owners = owners;
        this.patrimonio = patrimonio;
    }

    @Scheduled(cron = "${app.patrimonio.foto-cron:0 45 23 * * *}", zone = "${app.timezone:America/Sao_Paulo}")
    void fotografarTodos() {
        for (Owner o : owners.findAll()) {
            try {
                patrimonio.fotografar(o.getId());
            } catch (RuntimeException e) {
                log.warn("Falha na foto do patrimônio do owner {} ({}).", o.getId(), e.getClass().getSimpleName());
            }
        }
    }
}
