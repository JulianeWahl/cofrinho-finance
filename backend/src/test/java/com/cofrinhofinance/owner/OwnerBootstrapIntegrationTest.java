package com.cofrinhofinance.owner;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.TestAuth;
import com.cofrinhofinance.TestcontainersConfig;

/** Religar o servidor não pode desfazer o que a pessoa mudou no app (o .env só cria o usuário). */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class OwnerBootstrapIntegrationTest {

    @Autowired OwnerBootstrap bootstrap;
    @Autowired OwnerRepository owners;

    @Test
    void religarNaoVoltaONomeParaODoEnv() {
        Owner eu = owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow();
        eu.setNome("Nome que escolhi no app");
        owners.flush();

        bootstrap.run(new DefaultApplicationArguments());

        assertThat(owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow().getNome()).isEqualTo("Nome que escolhi no app");
    }
}
