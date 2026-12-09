package com.cofrinhofinance.recurring;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;

class RecurringPaymentTest {

    private static RecurringPayment assinatura(Periodicidade p, String primeira) {
        return new RecurringPayment(null, null, "x", BigDecimal.TEN, p, LocalDate.parse(primeira), false);
    }

    @Test
    void diaAncoraSobreviveAMesesCurtos() {
        RecurringPayment r = assinatura(Periodicidade.MENSAL, "2027-01-31");
        LocalDate fev = r.cobrancaSeguinte(LocalDate.parse("2027-01-31"));
        assertThat(fev).isEqualTo("2027-02-28");
        assertThat(r.cobrancaSeguinte(fev)).isEqualTo("2027-03-31");
    }

    @Test
    void anualVaiParaOMesmoDiaNoAnoSeguinte() {
        RecurringPayment r = assinatura(Periodicidade.ANUAL, "2028-02-29");
        assertThat(r.cobrancaSeguinte(LocalDate.parse("2028-02-29"))).isEqualTo("2029-02-28");
    }

    @Test
    void avancaAtePassarDeHoje() {
        RecurringPayment r = assinatura(Periodicidade.MENSAL, "2026-09-15");
        r.avancarAte(LocalDate.parse("2026-12-15"));
        assertThat(r.getProximaCobranca()).isEqualTo("2027-01-15");

        r.avancarAte(LocalDate.parse("2026-12-20"));
        assertThat(r.getProximaCobranca()).as("já está no futuro: não mexe").isEqualTo("2027-01-15");
    }
}
