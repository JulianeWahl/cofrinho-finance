package com.cofrinhofinance.telegram;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.TestcontainersConfig;

/** O mesmo update do Telegram não é processado duas vezes, nem depois de o servidor reiniciar. */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class RecentUpdatesIntegrationTest {

    @Autowired JdbcTemplate jdbc;

    @Test
    void reenvioDepoisDeReiniciarNaoProcessaDeNovo() {
        RecentUpdates antes = new RecentUpdates(jdbc);
        assertThat(antes.firstTime(987_654_321L)).isTrue();
        assertThat(antes.firstTime(987_654_321L)).isFalse();
        // "reiniciou": memória vazia, mas o banco lembra
        RecentUpdates depois = new RecentUpdates(jdbc);
        assertThat(depois.firstTime(987_654_321L)).isFalse();
        assertThat(depois.firstTime(987_654_322L)).isTrue();
    }
}
