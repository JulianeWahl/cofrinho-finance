package com.cofrinhofinance.installment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;

class InstallmentSplitTest {

    @Test
    void restoVaiParaAUltima() {
        List<BigDecimal> p = InstallmentService.split(new BigDecimal("100.00"), 3);
        assertThat(p).extracting(BigDecimal::toPlainString).containsExactly("33.33", "33.33", "33.34");
    }

    @Test
    void divisaoExata() {
        List<BigDecimal> p = InstallmentService.split(new BigDecimal("1200.00"), 12);
        assertThat(p).hasSize(12).allSatisfy(v -> assertThat(v).isEqualByComparingTo("100"));
    }

    @Test
    void somaSempreFecha() {
        BigDecimal total = new BigDecimal("1999.99");
        BigDecimal soma = InstallmentService.split(total, 7).stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        assertThat(soma).isEqualByComparingTo(total);
    }

    @Test
    void valorPequenoDemais() {
        assertThatThrownBy(() -> InstallmentService.split(new BigDecimal("0.05"), 10))
                .hasMessageContaining("pequeno demais");
    }
}
