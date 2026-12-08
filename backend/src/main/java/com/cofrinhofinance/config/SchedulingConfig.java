package com.cofrinhofinance.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Tarefas diárias: avisos no Telegram (app.telegram.avisos-cron) e sincronização
 * do Open Finance (app.pluggy.sync-cron). Um cron "-" desliga a tarefa.
 */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
public class SchedulingConfig {
}
