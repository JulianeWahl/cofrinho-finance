package com.cofrinhofinance.patrimonio;

import static org.hamcrest.Matchers.closeTo;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.TestAuth;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.category.CategoryRepository;
import com.cofrinhofinance.common.Tipo;
import com.jayway.jsonpath.JsonPath;

/**
 * Patrimônio de ponta a ponta, com o Banco Central de mentira (CDI 1% ao mês,
 * IPCA 0,4% ao mês, euro a R$ 6,00).
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class PatrimonioIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired CategoryRepository categories;
    @Autowired Clock clock;

    MockMvc mvc;
    LocalDate hoje;
    long corrente;
    long wise;
    long cartao;
    long cdb;
    long euro;

    @BeforeEach
    void dados() throws Exception {
        mvc = TestAuth.authenticatedMvc(context);
        hoje = LocalDate.now(clock);
        corrente = id(post("/api/accounts"), """
                {"nome": "Corrente", "moeda": "BRL", "saldoInicial": 10000}""");
        wise = id(post("/api/accounts"), """
                {"nome": "Wise", "moeda": "EUR", "saldoInicial": 1000}""");
        cartao = id(post("/api/accounts"), """
                {"nome": "Cartão", "moeda": "BRL", "saldoInicial": -500, "tipo": "CARTAO", "limite": 5000,
                 "diaFechamento": 3, "diaVencimento": 10}""");
        long mercado = categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context),
                "Mercado", Tipo.DESPESA).orElseThrow().getId();
        // dois meses completos de gastos: 3.000 em cada
        YearMonth atual = YearMonth.from(hoje);
        for (int m = 2; m >= 1; m--) {
            id(post("/api/transactions"), """
                    {"accountId": %d, "categoryId": %d, "valor": 3000, "data": "%s"}"""
                    .formatted(corrente, mercado, atual.minusMonths(m).atDay(1)));
        }
        cdb = id(post("/api/investimentos"), """
                {"nome": "CDB Banco Exemplo", "tipo": "RENDA_FIXA", "moeda": "BRL", "valor": 50000,
                 "valorAplicado": 45000, "dataAplicacao": "%s", "vencimento": "%s", "taxa": "110%% do CDI"}"""
                .formatted(hoje.minusYears(1), hoje.plusDays(30)));
        euro = id(post("/api/investimentos"), """
                {"nome": "Conta remunerada", "tipo": "CONTA_REMUNERADA", "moeda": "EUR", "valor": 2000}""");
    }

    @Test
    void resumoEmReaisEEurosSemCartoes() throws Exception {
        mvc.perform(get("/api/patrimonio"))
                .andExpect(status().isOk())
                // cada moeda separada, sem conversão
                .andExpect(jsonPath("$.porMoeda", hasSize(2)))
                .andExpect(jsonPath("$.porMoeda[0].moeda").value("BRL"))
                .andExpect(jsonPath("$.porMoeda[0].contas").value(4000.0))
                .andExpect(jsonPath("$.porMoeda[0].investido").value(50000.0))
                .andExpect(jsonPath("$.porMoeda[0].total").value(54000.0))
                .andExpect(jsonPath("$.porMoeda[1].moeda").value("EUR"))
                .andExpect(jsonPath("$.porMoeda[1].contas").value(1000.0))
                .andExpect(jsonPath("$.porMoeda[1].investido").value(2000.0))
                .andExpect(jsonPath("$.porMoeda[1].total").value(3000.0))
                .andExpect(jsonPath("$.porMoeda[1].emBrl").value(18000.0))
                // a soma em reais só com a cotação, que é a mesma de /api/cotacoes
                .andExpect(jsonPath("$.totalBrl").value(72000.0))
                .andExpect(jsonPath("$.cotacoes.fonte").value("PTAX"))
                .andExpect(jsonPath("$.cotacoes.reaisPor.EUR").value(6.0))
                .andExpect(jsonPath("$.contas", hasSize(2)))
                .andExpect(jsonPath("$.porTipo[0].tipo").value("RENDA_FIXA"))
                .andExpect(jsonPath("$.porTipo[1].tipo").value("CONTA_REMUNERADA"))
                .andExpect(jsonPath("$.porTipo[1].emBrl").value(12000.0))
                .andExpect(jsonPath("$.vencimentos[0].nome").value("CDB Banco Exemplo"))
                .andExpect(jsonPath("$.vencimentos[0].dias").value(30))
                // investimentos sem foto do mês passado: não dá para dizer quanto mudou
                .andExpect(jsonPath("$.variacaoMes").doesNotExist());
    }

    @Test
    void dolarFicaNaSuaLinhaEEntraNaSomaPelaPtax() throws Exception {
        id(post("/api/accounts"), """
                {"nome": "Conta em dólar", "moeda": "USD", "saldoInicial": 200}""");
        mvc.perform(get("/api/patrimonio"))
                .andExpect(jsonPath("$.porMoeda", hasSize(3)))
                .andExpect(jsonPath("$.porMoeda[2].moeda").value("USD"))
                .andExpect(jsonPath("$.porMoeda[2].total").value(200.0))
                .andExpect(jsonPath("$.porMoeda[2].emBrl").value(1000.0))
                .andExpect(jsonPath("$.totalBrl").value(73000.0));
        mvc.perform(get("/api/cotacoes"))
                .andExpect(jsonPath("$.fonte").value("PTAX"))
                .andExpect(jsonPath("$.reaisPor.BRL").value(1))
                .andExpect(jsonPath("$.reaisPor.EUR").value(6.0))
                .andExpect(jsonPath("$.reaisPor.USD").value(5.0));
    }

    @Test
    void reservaCobreMesesDeGasto() throws Exception {
        mvc.perform(get("/api/patrimonio"))
                .andExpect(jsonPath("$.reserva.itens").value(0))
                .andExpect(jsonPath("$.reserva.gastoMensal").value(3000.0))
                .andExpect(jsonPath("$.reserva.mesesDeGasto").value(2))
                .andExpect(jsonPath("$.reserva.metaMeses").value(6));

        send(put("/api/patrimonio/reserva"), """
                {"metaMeses": 3, "contaIds": [%d], "investimentoIds": [%d]}""".formatted(corrente, cdb))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reserva.valorBrl").value(54000.0))
                .andExpect(jsonPath("$.reserva.meses").value(18.0))
                .andExpect(jsonPath("$.reserva.metaMeses").value(3))
                .andExpect(jsonPath("$.reserva.itens").value(2))
                .andExpect(jsonPath("$.contas[?(@.nome == 'Corrente')].reserva").value(true));

        // cartão não é reserva; meta fora de 1 a 36 não vale
        send(put("/api/patrimonio/reserva"), """
                {"metaMeses": 3, "contaIds": [%d], "investimentoIds": []}""".formatted(cartao))
                .andExpect(status().isNotFound());
        send(put("/api/patrimonio/reserva"), """
                {"metaMeses": 0, "contaIds": [], "investimentoIds": []}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void evolucaoDozeMesesComContasDesdeSempreEInvestimentosDesdeAgora() throws Exception {
        String mes = YearMonth.from(hoje).toString();
        mvc.perform(get("/api/patrimonio/evolucao"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meses", hasSize(12)))
                .andExpect(jsonPath("$.investimentosDesde").value(mes))
                .andExpect(jsonPath("$.meses[11].mes").value(mes))
                .andExpect(jsonPath("$.meses[11].totalBrl").value(72000.0))
                .andExpect(jsonPath("$.meses[10].contas.BRL").value(4000.0))
                .andExpect(jsonPath("$.meses[10].investido").doesNotExist())
                .andExpect(jsonPath("$.meses[11].investido.EUR").value(2000.0))
                .andExpect(jsonPath("$.meses[11].cotacoes.EUR").value(6.0))
                .andExpect(jsonPath("$.meses[8].contas.BRL").value(10000.0))
                .andExpect(jsonPath("$.meses[8].contasEmBrl").value(16000.0));
    }

    @Test
    void rendimentoComparadoComCdiEIpca() throws Exception {
        mvc.perform(get("/api/patrimonio/rendimento"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.aplicado").value(45000.0))
                .andExpect(jsonPath("$.valor").value(50000.0))
                .andExpect(jsonPath("$.carteira").value(11.11))
                // 1% ao mês por 12 meses
                .andExpect(jsonPath("$.cdi").value(12.68))
                .andExpect(jsonPath("$.ipca").value(closeTo(4.5, 0.6)))
                .andExpect(jsonPath("$.seFosseCdi").value(closeTo(50707.0, 2.0)))
                .andExpect(jsonPath("$.itens", hasSize(1)))
                .andExpect(jsonPath("$.itens[0].rendeu").value(11.11))
                .andExpect(jsonPath("$.emOutraMoeda").value(1))
                .andExpect(jsonPath("$.semDados").value(0))
                .andExpect(jsonPath("$.indices", hasSize(12)))
                .andExpect(jsonPath("$.indices[0].cdi").value(1.0))
                .andExpect(jsonPath("$.indices[11].ipca").doesNotExist());
    }

    @Test
    void investimentoManualValidaEdita() throws Exception {
        // valor aplicado sem data (e vice-versa) não dá para comparar: pede os dois
        send(post("/api/investimentos"), """
                {"nome": "X", "tipo": "OUTRO", "moeda": "BRL", "valor": 10, "valorAplicado": 5}""")
                .andExpect(status().isUnprocessableContent());
        send(post("/api/investimentos"), """
                {"nome": "X", "tipo": "OUTRO", "moeda": "BRL", "valor": 10, "valorAplicado": 5, "dataAplicacao": "%s"}"""
                .formatted(hoje.plusDays(1)))
                .andExpect(status().isUnprocessableContent());
        send(post("/api/investimentos"), """
                {"nome": " ", "tipo": "OUTRO", "moeda": "BRL", "valor": 10}""")
                .andExpect(status().isBadRequest());

        send(put("/api/investimentos/" + euro), """
                {"nome": "Conta remunerada Wise", "tipo": "CONTA_REMUNERADA", "moeda": "EUR", "valor": 2100}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valor").value(2100.0))
                .andExpect(jsonPath("$.origem").value("MANUAL"));
        mvc.perform(delete("/api/investimentos/" + euro)).andExpect(status().isNoContent());
        mvc.perform(get("/api/investimentos")).andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void outraPessoaNaoVeNemMexe() throws Exception {
        MockMvc b = TestAuth.novoUsuario(context, "b-patrimonio@teste.local");
        b.perform(get("/api/investimentos")).andExpect(jsonPath("$", hasSize(0)));
        b.perform(get("/api/patrimonio"))
                .andExpect(jsonPath("$.totalBrl").value(0.0))
                .andExpect(jsonPath("$.contas", hasSize(0)))
                .andExpect(jsonPath("$.vencimentos", hasSize(0)));
        b.perform(get("/api/patrimonio/rendimento")).andExpect(jsonPath("$.itens", hasSize(0)));
        b.perform(put("/api/investimentos/" + cdb).contentType(MediaType.APPLICATION_JSON).content("""
                {"nome": "meu", "tipo": "OUTRO", "moeda": "BRL", "valor": 1}"""))
                .andExpect(status().isNotFound());
        b.perform(delete("/api/investimentos/" + cdb)).andExpect(status().isNotFound());
        b.perform(put("/api/patrimonio/reserva").contentType(MediaType.APPLICATION_JSON).content("""
                {"metaMeses": 6, "contaIds": [%d], "investimentoIds": []}""".formatted(corrente)))
                .andExpect(status().isNotFound());
        b.perform(put("/api/patrimonio/reserva").contentType(MediaType.APPLICATION_JSON).content("""
                {"metaMeses": 6, "contaIds": [], "investimentoIds": [%d]}""".formatted(cdb)))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/investimentos")).andExpect(jsonPath("$", hasSize(2)));
    }

    // ----------------------------------------------------------------- apoio

    private ResultActions send(MockHttpServletRequestBuilder req, String body) throws Exception {
        return mvc.perform(req.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private long id(MockHttpServletRequestBuilder req, String body) throws Exception {
        String r = send(req, body).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(r, "$.id")).longValue();
    }
}
