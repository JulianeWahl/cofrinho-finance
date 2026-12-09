package com.cofrinhofinance.telegram;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.YearMonth;

import org.junit.jupiter.api.Test;

class BotReportsTest {

    private static final LocalDate HOJE = LocalDate.of(2026, 3, 15);

    @Test
    void entendeVariosFormatosDeMes() {
        assertThat(BotReports.parseMes("02/2025", HOJE)).isEqualTo(YearMonth.of(2025, 2));
        assertThat(BotReports.parseMes("2025-11", HOJE)).isEqualTo(YearMonth.of(2025, 11));
        assertThat(BotReports.parseMes("3", HOJE)).isEqualTo(YearMonth.of(2026, 3));
        assertThat(BotReports.parseMes("Março", HOJE)).isEqualTo(YearMonth.of(2026, 3));
        assertThat(BotReports.parseMes("fev", HOJE)).isEqualTo(YearMonth.of(2026, 2));
        assertThat(BotReports.parseMes("novembro 2024", HOJE)).isEqualTo(YearMonth.of(2024, 11));
    }

    @Test
    void semAnoPegaOMesMaisRecente() {
        // em março, "dezembro" é o do ano passado
        assertThat(BotReports.parseMes("dezembro", HOJE)).isEqualTo(YearMonth.of(2025, 12));
        assertThat(BotReports.parseMes("12", HOJE)).isEqualTo(YearMonth.of(2025, 12));
    }

    @Test
    void recusaMesInvalido() {
        assertThatThrownBy(() -> BotReports.parseMes("13", HOJE)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> BotReports.parseMes("abacaxi", HOJE)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> BotReports.parseMes("março xyz", HOJE)).isInstanceOf(IllegalArgumentException.class);
    }
}
