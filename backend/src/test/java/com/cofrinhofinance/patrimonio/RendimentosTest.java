package com.cofrinhofinance.patrimonio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.NavigableMap;
import java.util.TreeMap;

import org.junit.jupiter.api.Test;

class RendimentosTest {

    private static NavigableMap<YearMonth, BigDecimal> umPorCento(YearMonth de, YearMonth ate) {
        NavigableMap<YearMonth, BigDecimal> m = new TreeMap<>();
        for (YearMonth x = de; !x.isAfter(ate); x = x.plusMonths(1)) {
            m.put(x, BigDecimal.ONE);
        }
        return m;
    }

    @Test
    void dozeMesesCheios() {
        var cdi = umPorCento(YearMonth.of(2026, 1), YearMonth.of(2026, 12));
        double f = Rendimentos.fator(LocalDate.of(2026, 1, 1), LocalDate.of(2027, 1, 1), cdi, true);
        assertThat(f).isCloseTo(Math.pow(1.01, 12), within(1e-9));
        assertThat(Rendimentos.percentual(f)).isEqualTo(12.68);
    }

    @Test
    void mesPelaMetadeContaSoOsDias() {
        var cdi = umPorCento(YearMonth.of(2026, 4), YearMonth.of(2026, 4));
        // 15 dos 30 dias de abril
        double f = Rendimentos.fator(LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 16), cdi, true);
        assertThat(f).isCloseTo(Math.pow(1.01, 0.5), within(1e-9));
    }

    @Test
    void cdiRepeteOUltimoMasIpcaNaoInventa() {
        var publicado = umPorCento(YearMonth.of(2026, 1), YearMonth.of(2026, 10));
        LocalDate de = LocalDate.of(2026, 10, 1);
        LocalDate ate = LocalDate.of(2026, 12, 1);
        assertThat(Rendimentos.fator(de, ate, publicado, true)).isCloseTo(Math.pow(1.01, 2), within(1e-9));
        assertThat(Rendimentos.fator(de, ate, publicado, false)).isCloseTo(1.01, within(1e-9));
    }

    @Test
    void semPeriodoNaoRende() {
        var cdi = umPorCento(YearMonth.of(2026, 1), YearMonth.of(2026, 12));
        assertThat(Rendimentos.fator(LocalDate.of(2026, 5, 5), LocalDate.of(2026, 5, 5), cdi, true)).isEqualTo(1.0);
    }

    @Test
    void tiposDaPluggy() {
        assertThat(TipoInvestimento.daPluggy("FIXED_INCOME", "CDB")).isEqualTo(TipoInvestimento.RENDA_FIXA);
        assertThat(TipoInvestimento.daPluggy("FIXED_INCOME", "TREASURY")).isEqualTo(TipoInvestimento.TESOURO);
        assertThat(TipoInvestimento.daPluggy("MUTUAL_FUND", "MULTIMARKET_FUND")).isEqualTo(TipoInvestimento.FUNDO);
        assertThat(TipoInvestimento.daPluggy("MUTUAL_FUND", "RETIREMENT")).isEqualTo(TipoInvestimento.PREVIDENCIA);
        assertThat(TipoInvestimento.daPluggy("SECURITY", null)).isEqualTo(TipoInvestimento.PREVIDENCIA);
        assertThat(TipoInvestimento.daPluggy("ETF", null)).isEqualTo(TipoInvestimento.ACOES);
        assertThat(TipoInvestimento.daPluggy("COE", null)).isEqualTo(TipoInvestimento.OUTRO);
        assertThat(TipoInvestimento.daPluggy(null, null)).isEqualTo(TipoInvestimento.OUTRO);
    }
}
