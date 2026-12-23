package com.cofrinhofinance.common.validacao;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;

/** As regras de docs/limites.md, uma a uma, sem subir o Spring. */
class LimitesTest {

    private static final LocalDate HOJE = LocalDate.of(2026, 12, 23);

    @Test
    void descricaoCortadaEm140ComReticencias() {
        assertThat(Limites.cortarDescricao("Padaria")).isEqualTo("Padaria");
        assertThat(Limites.cortarDescricao("a".repeat(140))).hasSize(140);
        String cortada = Limites.cortarDescricao("a".repeat(300));
        assertThat(cortada).hasSize(140).endsWith("…");
        assertThat(Limites.cortarDescricao(null)).isNull();
    }

    @Test
    void corteNaoPartiEmojiAoMeio() {
        // 138 letras + um emoji (2 chars) + resto: o corte cairia no meio do emoji
        String s = "a".repeat(138) + "😺" + "b".repeat(20);
        String cortada = Limites.cortarDescricao(s);
        assertThat(cortada).endsWith("…").hasSizeLessThanOrEqualTo(140);
        assertThat(Character.isHighSurrogate(cortada.charAt(cortada.length() - 2))).isFalse();
        assertThat(Limites.limitar("a".repeat(499) + "😺", 500)).hasSize(499);
    }

    @Test
    void limpadorTiraControlesEMarcasDeDirecao() {
        assertThat(TextoLimpo.limpar("  Padaria  ")).isEqualTo("Padaria");
        assertThat(TextoLimpo.limpar("linha 1\nlinha 2\tfim")).isEqualTo("linha 1 linha 2 fim");
        assertThat(TextoLimpo.limpar("a\u0000b\u0007c")).isEqualTo("abc");
        // RLO disfarçando "fdp.exe" como "exe.pdf"
        assertThat(TextoLimpo.limpar("fatura‮fdp.exe")).isEqualTo("faturafdp.exe");
        assertThat(TextoLimpo.limpar("﻿Mercado")).isEqualTo("Mercado");
        // sinais e acentos ficam: a tela mostra como texto
        assertThat(TextoLimpo.limpar("<script>alert('São João')</script>"))
                .isEqualTo("<script>alert('São João')</script>");
        assertThat(TextoLimpo.limpar("café 😺")).isEqualTo("café 😺");
        assertThat(TextoLimpo.limpar(null)).isNull();
    }

    @Test
    void valorPositivoDuasCasasAteNovecentosMilhoes() {
        Valor.Sinal p = Valor.Sinal.POSITIVO;
        assertThat(ValorValidator.erro(new BigDecimal("0.01"), p)).isNull();
        assertThat(ValorValidator.erro(new BigDecimal("999999999.99"), p)).isNull();
        assertThat(ValorValidator.erro(new BigDecimal("10.50"), p)).isNull();
        assertThat(ValorValidator.erro(new BigDecimal("10.500"), p)).isNull();
        assertThat(ValorValidator.erro(BigDecimal.ZERO, p)).isEqualTo(Limites.MSG_VALOR_ZERO);
        assertThat(ValorValidator.erro(new BigDecimal("-5"), p)).isEqualTo(Limites.MSG_VALOR_ZERO);
        assertThat(ValorValidator.erro(new BigDecimal("1.234"), p)).isEqualTo(Limites.MSG_VALOR_CASAS);
        assertThat(ValorValidator.erro(new BigDecimal("1000000000.00"), p)).isEqualTo(Limites.MSG_VALOR_MAXIMO);
        assertThat(ValorValidator.erro(null, p)).isNull();
    }

    @Test
    void valorComSinal() {
        assertThat(ValorValidator.erro(BigDecimal.ZERO, Valor.Sinal.ZERO_OU_MAIS)).isNull();
        assertThat(ValorValidator.erro(new BigDecimal("-1"), Valor.Sinal.ZERO_OU_MAIS))
                .isEqualTo(Limites.MSG_VALOR_NEGATIVO);
        assertThat(ValorValidator.erro(new BigDecimal("-2500.00"), Valor.Sinal.QUALQUER)).isNull();
        assertThat(ValorValidator.erro(new BigDecimal("-1000000000"), Valor.Sinal.QUALQUER))
                .isEqualTo(Limites.MSG_VALOR_MAXIMO);
    }

    @Test
    void dataDe2000AteUmAnoAFrente() {
        assertThat(DataDeLancamentoValidator.erro(LocalDate.of(2000, 1, 1), HOJE)).isNull();
        assertThat(DataDeLancamentoValidator.erro(LocalDate.of(2027, 12, 23), HOJE)).isNull();
        assertThat(DataDeLancamentoValidator.erro(LocalDate.of(1999, 12, 31), HOJE))
                .isEqualTo("Escolha uma data entre 2000 e 2027.");
        assertThat(DataDeLancamentoValidator.erro(LocalDate.of(2027, 12, 24), HOJE)).isNotNull();
        assertThat(DataDeLancamentoValidator.erro(null, HOJE)).isNull();
    }
}
