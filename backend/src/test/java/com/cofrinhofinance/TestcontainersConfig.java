package com.cofrinhofinance;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;
import org.testcontainers.utility.MountableFile;

/**
 * Postgres 17 real, inicializado com o mesmo creation.sql da produção.
 * Como o Hibernate roda com ddl-auto=validate, subir o contexto já prova que
 * as entidades batem com o schema.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfig {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer(DockerImageName.parse("postgres:17-alpine"))
                .withCopyFileToContainer(MountableFile.forHostPath("db/creation.sql"),
                        "/docker-entrypoint-initdb.d/01-creation.sql");
    }
}
