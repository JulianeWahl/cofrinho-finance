package com.cofrinhofinance.card;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.YearMonth;

import org.junit.jupiter.api.Test;

class CicloFaturaTest {

    @Test
    void fechaEVenceNoMesmoMes() {
        CicloFatura f = CicloFatura.doMes(YearMonth.of(2026, 3), 20, 28);
        assertThat(f.inicio()).isEqualTo(LocalDate.of(2026, 2, 20));
        assertThat(f.fim()).isEqualTo(LocalDate.of(2026, 3, 19));
        assertThat(f.fechamento()).isEqualTo(LocalDate.of(2026, 3, 20));
        assertThat(f.vencimento()).isEqualTo(LocalDate.of(2026, 3, 28));
    }

    @Test
    void fechaNoMesAnteriorAoVencimento() {
        CicloFatura f = CicloFatura.doMes(YearMonth.of(2026, 3), 28, 5);
        assertThat(f.fechamento()).isEqualTo(LocalDate.of(2026, 2, 28));
        assertThat(f.inicio()).isEqualTo(LocalDate.of(2026, 1, 28));
        assertThat(f.vencimento()).isEqualTo(LocalDate.of(2026, 3, 5));
    }

    @Test
    void compraNoDiaDoFechamentoVaiParaAProxima() {
        assertThat(CicloFatura.daCompra(LocalDate.of(2026, 3, 19), 20, 28).mes()).isEqualTo(YearMonth.of(2026, 3));
        assertThat(CicloFatura.daCompra(LocalDate.of(2026, 3, 20), 20, 28).mes()).isEqualTo(YearMonth.of(2026, 4));
        assertThat(CicloFatura.daCompra(LocalDate.of(2026, 3, 27), 28, 5).mes()).isEqualTo(YearMonth.of(2026, 4));
        assertThat(CicloFatura.daCompra(LocalDate.of(2026, 3, 28), 28, 5).mes()).isEqualTo(YearMonth.of(2026, 5));
    }

    @Test
    void diaInexistenteViraUltimoDoMes() {
        CicloFatura f = CicloFatura.doMes(YearMonth.of(2026, 3), 31, 10);
        assertThat(f.fechamento()).isEqualTo(LocalDate.of(2026, 2, 28));
        assertThat(f.inicio()).isEqualTo(LocalDate.of(2026, 1, 31));
    }

    @Test
    void ciclosSeguidosNaoSeSobrepoem() {
        CicloFatura mar = CicloFatura.doMes(YearMonth.of(2026, 3), 20, 28);
        CicloFatura abr = CicloFatura.doMes(YearMonth.of(2026, 4), 20, 28);
        assertThat(abr.inicio()).isEqualTo(mar.fim().plusDays(1));
    }

    @Test
    void status() {
        CicloFatura f = CicloFatura.doMes(YearMonth.of(2026, 3), 20, 28);
        assertThat(f.status(LocalDate.of(2026, 3, 19))).isEqualTo(CicloFatura.Status.ABERTA);
        assertThat(f.status(LocalDate.of(2026, 3, 20))).isEqualTo(CicloFatura.Status.FECHADA);
        assertThat(f.status(LocalDate.of(2026, 3, 28))).isEqualTo(CicloFatura.Status.FECHADA);
        assertThat(f.status(LocalDate.of(2026, 3, 29))).isEqualTo(CicloFatura.Status.PASSADA);
        assertThat(f.contem(LocalDate.of(2026, 2, 20))).isTrue();
        assertThat(f.contem(LocalDate.of(2026, 3, 20))).isFalse();
    }
}
