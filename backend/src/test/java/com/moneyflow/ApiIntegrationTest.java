package com.moneyflow;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.jayway.jsonpath.JsonPath;
import com.moneyflow.account.Account;
import com.moneyflow.account.AccountRepository;
import com.moneyflow.category.CategoryRepository;
import com.moneyflow.common.Moeda;
import com.moneyflow.common.Tipo;
import com.moneyflow.owner.Owner;
import com.moneyflow.owner.OwnerRepository;

/** Testes de ponta a ponta da API de contas, categorias e transações (Postgres real). */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class ApiIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired CategoryRepository categories;
    @Autowired OwnerRepository owners;
    @Autowired AccountRepository accounts;

    /** MockMvc que já envia o JWT obtido no login real do usuário de teste. */
    MockMvc mvc;

    @BeforeEach
    void autenticar() throws Exception {
        MockMvc anon = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        String body = anon.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email": "admin@teste.local", "senha": "senha-de-teste"}"""))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(body, "$.token");
        mvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .defaultRequest(get("/").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .build();
    }

    // ---------------------------------------------------------------- contas

    @Test
    void criaContaEListaComSaldoAtual() throws Exception {
        postJson("/api/accounts", """
                {"nome": "Nubank", "moeda": "BRL", "saldoInicial": 100.50}""")
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(jsonPath("$.nome").value("Nubank"))
                .andExpect(jsonPath("$.saldoAtual").value(100.50));

        mvc.perform(get("/api/accounts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].moeda").value("BRL"));
    }

    @Test
    void recusaContaComNomeDuplicadoIgnorandoMaiusculas() throws Exception {
        criarConta("Wise", "EUR");
        postJson("/api/accounts", """
                {"nome": "wise", "moeda": "EUR"}""")
                .andExpect(status().isConflict());
    }

    @Test
    void recusaMoedaNaoSuportada() throws Exception {
        postJson("/api/accounts", """
                {"nome": "Conta USD", "moeda": "USD"}""")
                .andExpect(status().isBadRequest());
    }

    // ------------------------------------------------------------ categorias

    @Test
    void listaCategoriasFiltrandoPorTipo() throws Exception {
        mvc.perform(get("/api/categories").param("tipo", "RECEITA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(4)))
                .andExpect(jsonPath("$[*].tipo").value(org.hamcrest.Matchers.everyItem(
                        org.hamcrest.Matchers.is("RECEITA"))));
    }

    // ----------------------------------------------------------- transações

    @Test
    void fluxoCompletoDeTransacoes() throws Exception {
        long conta = criarConta("Itaú", "BRL", "100.00");
        long mercado = categoria("Mercado", Tipo.DESPESA);
        long salario = categoria("Salário", Tipo.RECEITA);

        // tipo omitido -> vem da categoria; data omitida -> hoje
        long gasto = id(postJson("/api/transactions", """
                {"accountId": %d, "categoryId": %d, "valor": 25.90, "descricao": "  feira  "}"""
                .formatted(conta, mercado))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipo").value("DESPESA"))
                .andExpect(jsonPath("$.descricao").value("feira"))
                .andExpect(jsonPath("$.data").exists())
                .andExpect(jsonPath("$.categoryNome").value("Mercado")));

        postJson("/api/transactions", """
                {"accountId": %d, "categoryId": %d, "tipo": "RECEITA", "valor": 1000, "data": "2026-11-01"}"""
                .formatted(conta, salario))
                .andExpect(status().isCreated());

        // saldo = 100 + 1000 - 25,90
        mvc.perform(get("/api/accounts/" + conta))
                .andExpect(jsonPath("$.saldoAtual").value(1074.10));

        // filtros
        mvc.perform(get("/api/transactions").param("accountId", "" + conta).param("tipo", "DESPESA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].valor").value(25.90));
        mvc.perform(get("/api/transactions").param("from", "2026-11-01").param("to", "2026-11-30"))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].tipo").value("RECEITA"));
        mvc.perform(get("/api/transactions").param("categoryId", "" + salario))
                .andExpect(jsonPath("$.totalElements").value(1));

        // edição
        mvc.perform(put("/api/transactions/" + gasto).contentType(MediaType.APPLICATION_JSON).content("""
                        {"accountId": %d, "categoryId": %d, "valor": 30.00, "data": "2026-11-15"}"""
                        .formatted(conta, mercado)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valor").value(30.00))
                .andExpect(jsonPath("$.data").value("2026-11-15"));
        mvc.perform(get("/api/accounts/" + conta))
                .andExpect(jsonPath("$.saldoAtual").value(1070.00));

        // exclusão
        mvc.perform(delete("/api/transactions/" + gasto)).andExpect(status().isNoContent());
        mvc.perform(get("/api/transactions/" + gasto)).andExpect(status().isNotFound());
    }

    @Test
    void recusaTipoIncompativelComCategoria() throws Exception {
        long conta = criarConta("Carteira", "BRL");
        postJson("/api/transactions", """
                {"accountId": %d, "categoryId": %d, "tipo": "RECEITA", "valor": 10}"""
                .formatted(conta, categoria("Mercado", Tipo.DESPESA)))
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void validaValor() throws Exception {
        long conta = criarConta("Carteira", "BRL");
        long mercado = categoria("Mercado", Tipo.DESPESA);
        postJson("/api/transactions", """
                {"accountId": %d, "categoryId": %d, "valor": 0}""".formatted(conta, mercado))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.valor").exists());
        postJson("/api/transactions", """
                {"accountId": %d, "categoryId": %d, "valor": 1.234}""".formatted(conta, mercado))
                .andExpect(status().isBadRequest());
    }

    @Test
    void naoEnxergaContaDeOutroOwner() throws Exception {
        Owner outro = owners.save(new Owner("Outra Pessoa", "outra@teste.local", "x"));
        Account alheia = accounts.save(new Account(outro, "Conta Alheia", Moeda.BRL, BigDecimal.ZERO));

        mvc.perform(get("/api/accounts/" + alheia.getId())).andExpect(status().isNotFound());
        postJson("/api/transactions", """
                {"accountId": %d, "categoryId": %d, "valor": 10}"""
                .formatted(alheia.getId(), categoria("Mercado", Tipo.DESPESA)))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/accounts")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void recusaPeriodoInvertidoEOrdenacaoInvalida() throws Exception {
        mvc.perform(get("/api/transactions").param("from", "2026-12-31").param("to", "2026-01-01"))
                .andExpect(status().isUnprocessableContent());
        mvc.perform(get("/api/transactions").param("sort", "naoExiste"))
                .andExpect(status().isBadRequest());
    }

    // --------------------------------------------------------------- helpers

    private ResultActions postJson(String url, String json) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private long criarConta(String nome, String moeda) throws Exception {
        return criarConta(nome, moeda, "0");
    }

    private long criarConta(String nome, String moeda, String saldoInicial) throws Exception {
        return id(postJson("/api/accounts", """
                {"nome": "%s", "moeda": "%s", "saldoInicial": %s}""".formatted(nome, moeda, saldoInicial))
                .andExpect(status().isCreated()));
    }

    private long categoria(String nome, Tipo tipo) {
        return categories.findByNomeIgnoreCaseAndTipo(nome, tipo).orElseThrow().getId();
    }

    private static long id(ResultActions result) throws Exception {
        Number id = JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }
}
