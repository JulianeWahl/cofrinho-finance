package com.cofrinhofinance.telegram;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.YearMonth;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.TestAuth;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.pote.PoteDtos.PoteRequest;
import com.cofrinhofinance.pote.PoteService;

/** /pote pelo bot: listar, guardar, retirar, achar pelo nome e /desfazer. */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class BotPotesIntegrationTest {

    @Autowired BotService bot;
    @Autowired PoteService potes;
    @Autowired ApplicationContext context;
    @Autowired Clock clock;

    Long owner;

    @BeforeEach
    void setUp() {
        owner = TestAuth.adminId(context);
        YearMonth prazo = YearMonth.now(clock).plusMonths(7);
        potes.criar(owner, new PoteRequest("Viagem a Lisboa", "aviao", "turquesa", Moeda.EUR, new BigDecimal("3000"), prazo, null));
        potes.criar(owner, new PoteRequest("Notebook novo", "notebook", null, Moeda.BRL, new BigDecimal("6500"), null, null));
        potes.criar(owner, new PoteRequest("Viagem ao Rio", "aviao", null, Moeda.BRL, new BigDecimal("2000"), null, null));
    }

    @Test
    void listaGuardaRetiraEDesfaz() {
        assertThat(bot.handle(owner, "/pote")).startsWith("🫙 Seus potes")
                .contains("✈️ Viagem a Lisboa: € 0,00 de € 3.000,00 (0%) · guarde € 428,58 por mês até");

        assertThat(bot.handle(owner, "/pote lisboa 1.200")).isEqualTo("""
                ✅ Guardado € 1.200,00 em Viagem a Lisboa
                Agora: € 1.200,00 de € 3.000,00 (40%%) · guarde € 257,15 por mês até %s""".formatted(mes(7)));
        assertThat(bot.handle(owner, "/pote notebook -50")).startsWith("❌ Só tem R$ 0,00 no pote Notebook novo");
        assertThat(bot.handle(owner, "/pote notebook 500")).startsWith("✅ Guardado R$ 500,00 em Notebook novo");
        assertThat(bot.handle(owner, "/pote notebook −100")).startsWith("↩️ Retirado R$ 100,00 de Notebook novo")
                .contains("R$ 400,00 de R$ 6.500,00");

        assertThat(bot.handle(owner, "/desfazer")).isEqualTo("↩️ Desfeito: retirado R$ 100,00 no pote Notebook novo");
        assertThat(potes.listar(owner)).filteredOn(p -> p.nome().equals("Notebook novo"))
                .first().satisfies(p -> assertThat(p.guardado()).isEqualByComparingTo("500"));
    }

    @Test
    void metaBatidaPeloBotComemora() {
        assertThat(bot.handle(owner, "/pote rio 2000")).endsWith("🎉 Meta batida! O pote Viagem ao Rio chegou em R$ 2.000,00.");
    }

    @Test
    void nomeAmbiguoOuDesconhecidoEUsoErrado() {
        assertThat(bot.handle(owner, "/pote viagem 10"))
                .isEqualTo("❌ Mais de um pote combina com \"viagem\": Viagem a Lisboa, Viagem ao Rio. Escreva mais do nome.");
        assertThat(bot.handle(owner, "/pote carro 10")).startsWith("❌ Pote \"carro\" não encontrado. Seus potes:");
        assertThat(bot.handle(owner, "/pote lisboa")).isEqualTo(BotPotes.USO);
        assertThat(bot.handle(owner, "/pote lisboa abc")).isEqualTo(BotPotes.USO);
    }

    private String mes(int mais) {
        YearMonth m = YearMonth.now(clock).plusMonths(mais);
        String nome = m.getMonth().getDisplayName(java.time.format.TextStyle.SHORT, java.util.Locale.of("pt", "BR"))
                .replace(".", "");
        return nome + "/" + String.valueOf(m.getYear()).substring(2);
    }
}
