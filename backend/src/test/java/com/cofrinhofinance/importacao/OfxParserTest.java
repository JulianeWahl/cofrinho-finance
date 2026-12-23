package com.cofrinhofinance.importacao;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.importacao.OfxParser.OfxExtrato;

class OfxParserTest {

    private static byte[] arquivo(String nome) throws IOException {
        try (InputStream in = OfxParserTest.class.getResourceAsStream("/ofx/" + nome)) {
            return in.readAllBytes();
        }
    }

    @Test
    void contaSgmlEmWindows1252() throws IOException {
        OfxExtrato e = OfxParser.parse(arquivo("conta-itau-1252.ofx"));

        assertThat(e.moeda()).isEqualTo("BRL");
        assertThat(e.banco()).isEqualTo("0341");
        assertThat(e.conta()).isEqualTo("12345-6");
        assertThat(e.cartao()).isFalse();
        assertThat(e.inicio()).isEqualTo(LocalDate.of(2026, 11, 1));
        assertThat(e.fim()).isEqualTo(LocalDate.of(2026, 11, 30));
        assertThat(e.saldo()).isEqualByComparingTo("2400.72");
        assertThat(e.saldoEm()).isEqualTo(LocalDate.of(2026, 11, 30));

        List<ExtratoLinha> l = e.linhas();
        // a linha de valor zero é descartada
        assertThat(l).hasSize(6);
        assertThat(l.get(0)).isEqualTo(new ExtratoLinha("ofx:20261105001", LocalDate.of(2026, 11, 5),
                new BigDecimal("6500.00"), "SALARIO EMPRESA XYZ", "CREDIT"));
        // vírgula decimal e data com hora/fuso
        assertThat(l.get(1).valor()).isEqualByComparingTo("-1800.00");
        assertThat(l.get(1).data()).isEqualTo(LocalDate.of(2026, 11, 10));
        // NAME + MEMO diferentes, acentos do 1252 e entidades
        assertThat(l.get(2).descricao()).isEqualTo("IFOOD *RESTAURANTE · Pagamento São João & Cia");
    }

    @Test
    void semFitidGeraIdEstavelEDiferenciaCompraIgualNoMesmoDia() throws IOException {
        List<ExtratoLinha> l = OfxParser.parse(arquivo("conta-itau-1252.ofx")).linhas();
        ExtratoLinha uber1 = l.get(3);
        ExtratoLinha uber2 = l.get(4);
        assertThat(uber1.idExterno()).startsWith("ofx:h");
        assertThat(uber2.idExterno()).isEqualTo(uber1.idExterno() + "#2");
        // o mesmo arquivo lido de novo dá os mesmos ids (reimportar não duplica)
        List<ExtratoLinha> de_novo = OfxParser.parse(arquivo("conta-itau-1252.ofx")).linhas();
        assertThat(de_novo.get(3).idExterno()).isEqualTo(uber1.idExterno());
    }

    @Test
    void cartaoXmlUtf8() throws IOException {
        OfxExtrato e = OfxParser.parse(arquivo("cartao-nubank-utf8.ofx"));

        assertThat(e.cartao()).isTrue();
        assertThat(e.conta()).isEqualTo("nubank-cc");
        assertThat(e.inicio()).isEqualTo(LocalDate.of(2026, 11, 3));
        assertThat(e.linhas()).extracting(ExtratoLinha::descricao)
                .containsExactly("Spotify", "Carrefour Pinheiros", "Pagamento recebido");
        assertThat(e.linhas()).extracting(ExtratoLinha::valor)
                .usingElementComparator(BigDecimal::compareTo)
                .containsExactly(new BigDecimal("-21.90"), new BigDecimal("-187.43"), new BigDecimal("2206.38"));
        assertThat(e.linhas().get(0).idExterno()).isEqualTo("ofx:6542a1b2-0001");
    }

    @Test
    void arquivoQueNaoEOfx() {
        byte[] csv = "data;valor\n2026-12-01;10,00\n".getBytes(StandardCharsets.UTF_8);
        assertThatThrownBy(() -> OfxParser.parse(csv)).isInstanceOf(BusinessException.class)
                .hasMessageContaining("não parece ser um extrato OFX");
    }

    @Test
    void utf8SemDeclaracaoEWindows1252SemDeclaracao() {
        String ofx = "<OFX><STMTTRN><DTPOSTED>20261201<TRNAMT>-5<FITID>1<MEMO>Padaria São João</STMTTRN></OFX>";
        assertThat(OfxParser.parse(ofx.getBytes(StandardCharsets.UTF_8)).linhas().get(0).descricao())
                .isEqualTo("Padaria São João");
        assertThat(OfxParser.parse(ofx.getBytes(java.nio.charset.Charset.forName("windows-1252"))).linhas().get(0)
                .descricao()).isEqualTo("Padaria São João");
    }

    @Test
    void valoresEDatas() {
        assertThat(OfxParser.valor("1.234,56")).isEqualByComparingTo("1234.56");
        assertThat(OfxParser.valor("+100")).isEqualByComparingTo("100.00");
        assertThat(OfxParser.valor("-0.5")).isEqualByComparingTo("-0.50");
        assertThat(OfxParser.valor("abc")).isNull();
        assertThat(OfxParser.data("20261205120000.000[-3:BRT]")).isEqualTo(LocalDate.of(2026, 12, 5));
        assertThat(OfxParser.data("2026")).isNull();
        assertThat(OfxParser.data("20261340")).isNull();
    }

    @Test
    void idMuitoLongoViraHash() {
        String id = OfxParser.idExterno("x".repeat(300));
        assertThat(id).startsWith("ofx:h").hasSizeLessThanOrEqualTo(120);
    }

    @Test
    void descricaoComNameEMemo() {
        assertThat(OfxParser.descricao("NETFLIX", "NETFLIX.COM SAO PAULO")).isEqualTo("NETFLIX.COM SAO PAULO");
        assertThat(OfxParser.descricao("COMPRA CARTAO", null)).isEqualTo("COMPRA CARTAO");
        assertThat(OfxParser.descricao("  ", "  Pix  enviado ")).isEqualTo("Pix enviado");
    }
}
