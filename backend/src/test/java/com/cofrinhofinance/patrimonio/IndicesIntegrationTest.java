package com.cofrinhofinance.patrimonio;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;

import com.cofrinhofinance.BcbDeMentira;
import com.cofrinhofinance.TestcontainersConfig;

/** Cache do Banco Central: uma busca por dia; se ele cai, vale o guardado e só tenta de novo em 1 hora. */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
class IndicesIntegrationTest {

    @Autowired Indices indices;
    @Autowired BcbDeMentira bcb;
    @Autowired JdbcClient jdbc;

    @BeforeEach
    void limpar() {
        jdbc.sql("delete from indice where serie = 'EUR'").update();
        jdbc.sql("delete from indice_busca where serie = 'EUR'").update();
        bcb.chamadas.set(0);
        bcb.foraDoAr = false;
    }

    @AfterEach
    void religar() {
        bcb.foraDoAr = false;
    }

    @Test
    void buscaUmaVezPorDiaEGuardaNoBanco() {
        LocalDate hoje = LocalDate.now();
        assertThat(indices.euro(hoje)).get().extracting(Indices.Cotacao::valor)
                .satisfies(v -> assertThat(v).isEqualByComparingTo("6.0"));
        assertThat(indices.euro(hoje)).isPresent();
        assertThat(bcb.chamadas.get()).isEqualTo(1);
        assertThat(jdbc.sql("select count(*) from indice where serie = 'EUR'").query(Long.class).single())
                .isGreaterThan(300);

        // no dia seguinte busca de novo, só o final (com folga para revisões)
        ontem();
        indices.euro(hoje);
        assertThat(bcb.chamadas.get()).isEqualTo(2);
    }

    @Test
    void bancoCentralForaDoArUsaOGuardadoEEsperaUmaHora() {
        LocalDate hoje = LocalDate.now();
        indices.euro(hoje);
        ontem();
        bcb.foraDoAr = true;

        assertThat(indices.euro(hoje)).isPresent();
        assertThat(bcb.chamadas.get()).isEqualTo(2);
        assertThat(indices.euro(hoje)).isPresent();
        assertThat(bcb.chamadas.get()).isEqualTo(2);

        // passou mais de uma hora: tenta de novo
        jdbc.sql("update indice_busca set tentativa_em = now() - interval '61 minutes' where serie = 'EUR'").update();
        bcb.foraDoAr = false;
        indices.euro(hoje);
        assertThat(bcb.chamadas.get()).isEqualTo(3);
    }

    @Test
    void nuncaBuscouEOBancoCentralCaiu() {
        bcb.foraDoAr = true;
        assertThat(indices.euro(LocalDate.now())).isEmpty();
    }

    private void ontem() {
        jdbc.sql("""
                update indice_busca set sucesso_em = now() - interval '1 day', tentativa_em = now() - interval '1 day'
                where serie = 'EUR'""").update();
    }
}
