package com.cofrinhofinance.auth;

import org.springframework.test.context.TestContext;
import org.springframework.test.context.TestExecutionListener;

/**
 * Todos os testes chamam a API do mesmo IP (127.0.0.1): sem isto, os limites por IP de um
 * teste vazariam para o próximo. Registrado em META-INF/spring.factories (só nos testes).
 */
public class LimitesLimpos implements TestExecutionListener {

    @Override
    public void afterTestMethod(TestContext testContext) {
        if (testContext.hasApplicationContext()) {
            testContext.getApplicationContext().getBeanProvider(LoginAttemptLimiter.class)
                    .ifAvailable(LoginAttemptLimiter::limparTudo);
            testContext.getApplicationContext().getBeanProvider(com.cofrinhofinance.common.LimiteDeUso.class)
                    .ifAvailable(com.cofrinhofinance.common.LimiteDeUso::limparTudo);
        }
    }
}
