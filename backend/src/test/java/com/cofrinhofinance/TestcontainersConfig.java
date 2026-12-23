package com.cofrinhofinance;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * Postgres 17 real e vazio: o schema vem das mesmas migrações Flyway da produção.
 * Como o Hibernate roda com ddl-auto=validate, subir o contexto já prova que
 * as entidades batem com o resultado das migrações.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfig {

    static final DockerImageName POSTGRES = DockerImageName.parse("postgres:17-alpine");

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer(POSTGRES);
    }

    /** Os e-mails (códigos) ficam em memória para os testes lerem. */
    @Bean
    @Primary
    CaixaDeEmails caixaDeEmails() {
        return new CaixaDeEmails();
    }

    /** Séries do Banco Central fixas, sem internet. */
    @Bean
    @Primary
    BcbDeMentira bcbDeMentira() {
        return new BcbDeMentira();
    }

    /** Cotação de reserva (BCE) fixa, sem internet. */
    @Bean
    @Primary
    BceDeMentira bceDeMentira() {
        return new BceDeMentira();
    }
}
