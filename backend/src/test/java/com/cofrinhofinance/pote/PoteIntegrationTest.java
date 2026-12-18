package com.cofrinhofinance.pote;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.YearMonth;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.TestAuth;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.category.CategoryRepository;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.pote.PoteDtos.MetaAtingida;
import com.jayway.jsonpath.JsonPath;

@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
@RecordApplicationEvents
class PoteIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired CategoryRepository categories;
    @Autowired Clock clock;
    @Autowired ApplicationEvents eventos;

    MockMvc mvc;
    YearMonth atual;

    @BeforeEach
    void setUp() throws Exception {
        mvc = TestAuth.authenticatedMvc(context);
        atual = YearMonth.now(clock);
    }

    @Test
    void guardaRetiraCalculaOPlanoEAvisaAMetaUmaVez() throws Exception {
        long viagem = id(send(post("/api/potes"), """
                {"nome": "Viagem a Lisboa", "icone": "aviao", "cor": "turquesa", "moeda": "EUR", "meta": 3000,
                 "prazo": "%s"}""".formatted(atual.plusMonths(7)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.guardado").value(0.0))
                .andExpect(jsonPath("$.situacao").value("GUARDAR"))
                .andExpect(jsonPath("$.meses").value(7))
                .andExpect(jsonPath("$.porMes").value(428.58)));

        send(post("/api/potes/" + viagem + "/movimentos"), """
                {"valor": 1200, "descricao": "13º"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pote.guardado").value(1200.0))
                .andExpect(jsonPath("$.pote.percentual").value(40.0))
                .andExpect(jsonPath("$.pote.porMes").value(257.15))
                .andExpect(jsonPath("$.chegouNaMeta").value(false));

        // não dá para tirar mais do que tem
        send(post("/api/potes/" + viagem + "/movimentos"), """
                {"valor": -2000}""")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value(containsString("Só tem € 1.200,00")));

        send(post("/api/potes/" + viagem + "/movimentos"), """
                {"valor": 1800}""")
                .andExpect(jsonPath("$.chegouNaMeta").value(true))
                .andExpect(jsonPath("$.pote.situacao").value("COMPLETO"))
                .andExpect(jsonPath("$.pote.concluidoEm").isNotEmpty());
        assertThat(eventos.stream(MetaAtingida.class)).hasSize(1);

        // passou de novo da meta sem cair abaixo: nada de novo aviso
        send(post("/api/potes/" + viagem + "/movimentos"), """
                {"valor": 10}""").andExpect(jsonPath("$.chegouNaMeta").value(false));
        // caiu abaixo e voltou: avisa outra vez
        send(post("/api/potes/" + viagem + "/movimentos"), """
                {"valor": -110}""")
                .andExpect(jsonPath("$.pote.situacao").value("GUARDAR"))
                .andExpect(jsonPath("$.pote.concluidoEm").doesNotExist());
        send(post("/api/potes/" + viagem + "/movimentos"), """
                {"valor": 100}""").andExpect(jsonPath("$.chegouNaMeta").value(true));
        assertThat(eventos.stream(MetaAtingida.class)).hasSize(2);

        String movs = mvc.perform(get("/api/potes/" + viagem + "/movimentos"))
                .andExpect(jsonPath("$", hasSize(5)))
                .andReturn().getResponse().getContentAsString();
        long ultimo = ((Number) JsonPath.read(movs, "$[0].id")).longValue();
        mvc.perform(delete("/api/potes/" + viagem + "/movimentos/" + ultimo))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.guardado").value(2900.0));
    }

    @Test
    void validaNomeIconeMetaEPrazo() throws Exception {
        send(post("/api/potes"), """
                {"nome": "Notebook", "icone": "notebook", "moeda": "BRL", "meta": 6500}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.situacao").value("SEM_PRAZO"))
                .andExpect(jsonPath("$.falta").value(6500.0));
        send(post("/api/potes"), """
                {"nome": "notebook", "icone": "notebook", "moeda": "BRL", "meta": 1}""")
                .andExpect(status().isConflict());
        send(post("/api/potes"), """
                {"nome": "X", "icone": "nao-existe", "moeda": "BRL", "meta": 1}""")
                .andExpect(status().isUnprocessableContent());
        send(post("/api/potes"), """
                {"nome": "Y", "icone": "casa", "moeda": "BRL"}""")
                .andExpect(status().isUnprocessableContent());
        send(post("/api/potes"), """
                {"nome": "Atrasado", "icone": "casa", "moeda": "BRL", "meta": 100, "prazo": "%s"}"""
                .formatted(atual.minusMonths(1)))
                .andExpect(jsonPath("$.situacao").value("ATRASADO"));
    }

    @Test
    void poteReservaAcompanhaOPatrimonio() throws Exception {
        long conta = id(send(post("/api/accounts"), """
                {"nome": "Poupança", "moeda": "BRL", "saldoInicial": 20000}"""));
        long mercado = categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context),
                "Mercado", Tipo.DESPESA).orElseThrow().getId();
        send(post("/api/transactions"), """
                {"accountId": %d, "categoryId": %d, "valor": 2000, "data": "%s"}"""
                .formatted(conta, mercado, atual.minusMonths(1).atDay(1))).andExpect(status().isCreated());
        send(put("/api/patrimonio/reserva"), """
                {"metaMeses": 6, "contaIds": [%d], "investimentoIds": []}""".formatted(conta))
                .andExpect(status().isOk());

        long reserva = id(send(post("/api/potes"), """
                {"nome": "Reserva de emergência", "icone": "dinheiro", "tipo": "RESERVA", "moeda": "EUR", "meta": 1}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipo").value("RESERVA"))
                .andExpect(jsonPath("$.moeda").value("BRL"))
                // 20.000 − 2.000 de gasto; meta = 6 meses × 2.000
                .andExpect(jsonPath("$.guardado").value(18000.0))
                .andExpect(jsonPath("$.meta").value(12000.0))
                .andExpect(jsonPath("$.situacao").value("COMPLETO")));

        send(post("/api/potes/" + reserva + "/movimentos"), """
                {"valor": 100}""")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value(containsString("acompanha a reserva")));
        send(post("/api/potes"), """
                {"nome": "Outra reserva", "icone": "dinheiro", "tipo": "RESERVA"}""")
                .andExpect(status().isConflict());
        // a Reserva vem primeiro na lista
        send(post("/api/potes"), """
                {"nome": "Carro", "icone": "carro", "moeda": "BRL", "meta": 50000}""");
        mvc.perform(get("/api/potes"))
                .andExpect(jsonPath("$[0].tipo").value("RESERVA"))
                .andExpect(jsonPath("$[1].nome").value("Carro"));
    }

    @Test
    void outraPessoaNaoVeNemMexe() throws Exception {
        long pote = id(send(post("/api/potes"), """
                {"nome": "Segredo", "icone": "presente", "moeda": "BRL", "meta": 500}"""));
        MockMvc b = TestAuth.novoUsuario(context, "b-potes@teste.local");
        b.perform(get("/api/potes")).andExpect(jsonPath("$", hasSize(0)));
        b.perform(get("/api/potes/" + pote)).andExpect(status().isNotFound());
        b.perform(get("/api/potes/" + pote + "/movimentos")).andExpect(status().isNotFound());
        b.perform(post("/api/potes/" + pote + "/movimentos").contentType(MediaType.APPLICATION_JSON)
                .content("{\"valor\": 10}")).andExpect(status().isNotFound());
        b.perform(put("/api/potes/" + pote).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\": \"meu\", \"icone\": \"casa\", \"moeda\": \"BRL\", \"meta\": 1}"))
                .andExpect(status().isNotFound());
        b.perform(delete("/api/potes/" + pote)).andExpect(status().isNotFound());
        // B pode ter um pote com o mesmo nome
        b.perform(post("/api/potes").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\": \"Segredo\", \"icone\": \"casa\", \"moeda\": \"BRL\", \"meta\": 1}"))
                .andExpect(status().isCreated());
        mvc.perform(get("/api/potes/" + pote)).andExpect(jsonPath("$.nome").value("Segredo"));
    }

    // ----------------------------------------------------------------- apoio

    private ResultActions send(MockHttpServletRequestBuilder req, String body) throws Exception {
        return mvc.perform(req.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private long id(ResultActions r) throws Exception {
        return ((Number) JsonPath.read(r.andReturn().getResponse().getContentAsString(), "$.id")).longValue();
    }
}
