package com.cofrinhofinance.telegram;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.cofrinhofinance.telegram.CommandParser.Command;

class CommandParserTest {

    // ---------------------------------------------------------------- comandos

    @Test
    void separaNomeArgumentosEConta() {
        Command c = CommandParser.parse("/gasto 25,90 Mercado feira da semana @Nubank").orElseThrow();
        assertThat(c.name()).isEqualTo("gasto");
        assertThat(c.args()).containsExactly("25,90", "Mercado", "feira", "da", "semana");
        assertThat(c.account()).isEqualTo("Nubank");
    }

    @Test
    void contaPodeVirEmQualquerPosicaoEUnderscoreViraEspaco() {
        Command c = CommandParser.parse("/gasto @Conta_Conjunta 10 Mercado").orElseThrow();
        assertThat(c.account()).isEqualTo("Conta Conjunta");
        assertThat(c.args()).containsExactly("10", "Mercado");
    }

    @Test
    void aceitaHifenOuUnderscoreEMaiusculas() {
        assertThat(CommandParser.parse("/add-categoria Pet despesa").orElseThrow().name()).isEqualTo("add-categoria");
        assertThat(CommandParser.parse("/add_categoria Pet despesa").orElseThrow().name()).isEqualTo("add-categoria");
        assertThat(CommandParser.parse("/GASTO 1 x").orElseThrow().name()).isEqualTo("gasto");
    }

    @Test
    void removeMencaoAoBotEmGrupos() {
        Command c = CommandParser.parse("/contas@CofrinhoFinanceBot").orElseThrow();
        assertThat(c.name()).isEqualTo("contas");
        assertThat(c.account()).isNull();
    }

    @Test
    void toleraEspacosExtras() {
        Command c = CommandParser.parse("  /gasto   25,90    Mercado  ").orElseThrow();
        assertThat(c.args()).containsExactly("25,90", "Mercado");
    }

    @Test
    void arrobaSozinhaNaoEhConta() {
        Command c = CommandParser.parse("/gasto 10 Lazer show @").orElseThrow();
        assertThat(c.account()).isNull();
        assertThat(c.args()).containsExactly("10", "Lazer", "show", "@");
    }

    @Test
    void textoQueNaoEhComando() {
        assertThat(CommandParser.parse("oi")).isEmpty();
        assertThat(CommandParser.parse("/")).isEmpty();
        assertThat(CommandParser.parse("")).isEmpty();
        assertThat(CommandParser.parse(null)).isEmpty();
    }

    @Test
    void comandoSemArgumentos() {
        assertThat(CommandParser.parse("/help").orElseThrow().args()).isEqualTo(List.of());
    }

    // ------------------------------------------------------------------ valores

    @ParameterizedTest
    @CsvSource({
            "'25,90',      25.90",
            "'25,9',       25.90",
            "'25',         25.00",
            "'0,01',       0.01",
            "'1.234,56',   1234.56",
            "'1.234',      1234.00",
            "'1.234.567,8', 1234567.80",
            "'1234,56',    1234.56",
            "'25.90',      25.90",
            "'25.9',       25.90",
            "'R$25,90',    25.90",
            "'€12',        12.00",
    })
    void valoresValidos(String raw, String expected) {
        assertThat(CommandParser.parseAmount(raw)).isEqualByComparingTo(expected);
        assertThat(CommandParser.parseAmount(raw).scale()).isEqualTo(2);
    }

    @ParameterizedTest
    @ValueSource(strings = {"abc", "25,901", "-10", "1,2,3", "12.34.5", "1.23,45", ",50", "25,", "", "1e5"})
    void valoresInvalidos(String raw) {
        assertThatThrownBy(() -> CommandParser.parseAmount(raw))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Valor inválido");
    }

    @Test
    void zeroEValorGrandeDemais() {
        assertThatThrownBy(() -> CommandParser.parseAmount("0,00")).hasMessageContaining("maior que zero");
        assertThatThrownBy(() -> CommandParser.parseAmount("99999999999999")).hasMessageContaining("grande demais");
        assertThat(CommandParser.parseAmount("9999999999999,99")).isEqualByComparingTo("9999999999999.99");
    }

    // ------------------------------------------------------------- normalização

    @Test
    void normalizaAcentosEMaiusculas() {
        assertThat(CommandParser.normalize("Saúde")).isEqualTo("saude");
        assertThat(CommandParser.normalize("  EDUCAÇÃO  ")).isEqualTo("educacao");
        assertThat(CommandParser.normalize("Conta   Conjunta")).isEqualTo("conta conjunta");
    }
}
