package com.cofrinhofinance.cambio;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;

import com.cofrinhofinance.BcbDeMentira;
import com.cofrinhofinance.BceDeMentira;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.common.Moeda;

/** Uma fonte só: PTAX para todas as moedas; sem ela, BCE para todas (nunca uma de cada). */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
class CambioIntegrationTest {

    @Autowired Cambio cambio;
    @Autowired BcbDeMentira bcb;
    @Autowired BceDeMentira bce;
    @Autowired JdbcClient jdbc;

    @AfterEach
    void religar() {
        bcb.foraDoAr = false;
        // os outros testes voltam a ter PTAX: busca o dólar de novo e esquece a reserva guardada
        jdbc.sql("delete from indice_busca where serie = 'USD'").update();
        cambio.esquecerReserva();
    }

    @Test
    void ptaxQuandoTemESoEntaoOBce() {
        Cambio.Cotacoes ptax = cambio.atuais();
        assertThat(ptax.fonte()).isEqualTo(Cambio.Fonte.PTAX);
        assertThat(ptax.reaisPor().get(Moeda.EUR)).isEqualByComparingTo("6.0");
        assertThat(ptax.reaisPor().get(Moeda.USD)).isEqualByComparingTo("5.0");
        assertThat(ptax.reaisPor().get(Moeda.BRL)).isEqualByComparingTo("1");

        // sem a PTAX do dólar guardada e o Banco Central fora do ar: as duas moedas vão para o BCE
        jdbc.sql("delete from indice where serie = 'USD'").update();
        jdbc.sql("delete from indice_busca where serie = 'USD'").update();
        bcb.foraDoAr = true;
        Cambio.Cotacoes reserva = cambio.atuais();
        assertThat(reserva.fonte()).isEqualTo(Cambio.Fonte.BCE);
        assertThat(reserva.reaisPor().get(Moeda.EUR)).isEqualByComparingTo("6.10");
        assertThat(reserva.reaisPor().get(Moeda.USD)).isEqualByComparingTo("5.10");
        assertThat(reserva.emReais(new java.math.BigDecimal("100"), Moeda.USD)).get()
                .satisfies(v -> assertThat(v).isEqualByComparingTo("510.00"));
        assertThat(bce.chamadas.get()).isPositive();
    }
}
