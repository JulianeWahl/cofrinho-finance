package com.cofrinhofinance.owner;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;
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
    @Autowired PasswordEncoder encoder;

    @Test
    void religarNaoVoltaONomeParaODoEnv() {
        Owner eu = owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow();
        eu.setNome("Nome que escolhi no app");
        owners.flush();

        bootstrap.run(new DefaultApplicationArguments());

        assertThat(owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow().getNome()).isEqualTo("Nome que escolhi no app");
    }

    @Test
    void oPrimeiroUsuarioEhAdminComEmailConfirmado() {
        Owner eu = owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow();
        assertThat(eu.isAdmin()).isTrue();
        assertThat(eu.isEmailConfirmado()).isTrue();
    }

    /** A senha é trocada pelo app: religar com o ADMIN_PASSWORD do .env não pode desfazer a troca. */
    @Test
    void religarNaoVoltaASenhaParaADoEnv() {
        Owner eu = owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow();
        eu.setSenhaHash(encoder.encode("senha trocada no app"));
        owners.flush();

        bootstrap.run(new DefaultApplicationArguments());

        Owner depois = owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow();
        assertThat(encoder.matches("senha trocada no app", depois.getSenhaHash())).isTrue();
        assertThat(encoder.matches(TestAuth.ADMIN_PASSWORD, depois.getSenhaHash())).isFalse();
    }
}
