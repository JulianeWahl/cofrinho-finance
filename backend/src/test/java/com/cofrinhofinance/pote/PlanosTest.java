package com.cofrinhofinance.pote;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.YearMonth;

import org.junit.jupiter.api.Test;

import com.cofrinhofinance.pote.PoteDtos.Situacao;

class PlanosTest {

    private static final YearMonth DEZ = YearMonth.of(2026, 12);

    private static Planos.Plano plano(String meta, String guardado, YearMonth prazo) {
        return Planos.calcular(meta == null ? null : new BigDecimal(meta), new BigDecimal(guardado), prazo, DEZ);
    }

    @Test
    void guardePorMesArredondaParaCima() {
        Planos.Plano p = plano("3000", "1200", YearMonth.of(2027, 7));
        assertThat(p.situacao()).isEqualTo(Situacao.GUARDAR);
        assertThat(p.meses()).isEqualTo(7);
        assertThat(p.porMes()).isEqualByComparingTo("257.15");
        assertThat(p.percentual()).isEqualTo(40.0);
    }

    @Test
    void prazoNesteMesGuardaTudoAgora() {
        Planos.Plano p = plano("1000", "400", DEZ);
        assertThat(p.situacao()).isEqualTo(Situacao.GUARDAR);
        assertThat(p.porMes()).isEqualByComparingTo("600");
    }

    @Test
    void completoAtrasadoSemPrazoESemMeta() {
        assertThat(plano("1000", "1000", DEZ).situacao()).isEqualTo(Situacao.COMPLETO);
        assertThat(plano("1000", "1500", null).percentual()).isEqualTo(150.0);
        assertThat(plano("1000", "100", YearMonth.of(2026, 11)).situacao()).isEqualTo(Situacao.ATRASADO);
        assertThat(plano("1000", "100", null).situacao()).isEqualTo(Situacao.SEM_PRAZO);
        assertThat(plano(null, "100", null).situacao()).isEqualTo(Situacao.SEM_META);
    }
}
