package com.cofrinhofinance.account;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.TestAuth;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.category.CategoryRepository;
import com.cofrinhofinance.common.Tipo;
import com.jayway.jsonpath.JsonPath;

/** Tela de configurações: editar e excluir contas, mudar o nome exibido. */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class AccountManagementIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired CategoryRepository categories;

    MockMvc mvc;

    @BeforeEach
    void setUp() throws Exception {
        mvc = TestAuth.authenticatedMvc(context);
    }

    @Test
    void editaContaECartaoMasNaoMudaMoedaNemTipo() throws Exception {
        long conta = conta("""
                {"nome": "Nubank", "moeda": "BRL", "saldoInicial": 100}""");
        put(conta, """
                {"nome": "Nubank conta", "moeda": "BRL", "saldoInicial": 250.5, "instituicao": "Nubank"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nome").value("Nubank conta"))
                .andExpect(jsonPath("$.saldoInicial").value(250.5))
                .andExpect(jsonPath("$.saldoAtual").value(250.5))
                .andExpect(jsonPath("$.instituicao").value("Nubank"));

        put(conta, """
                {"nome": "Nubank conta", "moeda": "EUR"}""")
                .andExpect(status().isUnprocessableEntity());
        put(conta, """
                {"nome": "Nubank conta", "moeda": "BRL", "tipo": "CARTAO", "limite": 100, "diaFechamento": 1, "diaVencimento": 8}""")
                .andExpect(status().isUnprocessableEntity());

        long cartao = conta("""
                {"nome": "Roxinho", "moeda": "BRL", "tipo": "CARTAO", "limite": 1000, "diaFechamento": 3, "diaVencimento": 10}""");
        put(cartao, """
                {"nome": "Roxinho", "moeda": "BRL", "tipo": "CARTAO", "limite": 2500, "diaFechamento": 5, "diaVencimento": 12}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.limite").value(2500))
                .andExpect(jsonPath("$.diaFechamento").value(5));

        // nome repetido
        put(cartao, """
                {"nome": "nubank CONTA", "moeda": "BRL", "tipo": "CARTAO", "limite": 2500, "diaFechamento": 5, "diaVencimento": 12}""")
                .andExpect(status().isConflict());
    }

    @Test
    void excluirContaLevaLancamentosEAsDuasPernasDaTransferencia() throws Exception {
        long corrente = conta("""
                {"nome": "Corrente", "moeda": "BRL", "saldoInicial": 1000}""");
        long poupanca = conta("""
                {"nome": "Poupança", "moeda": "BRL", "saldoInicial": 0}""");
        long mercado = categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context), "Mercado", Tipo.DESPESA).orElseThrow().getId();

        mvc.perform(post("/api/transactions").contentType(MediaType.APPLICATION_JSON).content("""
                {"accountId": %d, "categoryId": %d, "tipo": "DESPESA", "valor": 50}""".formatted(corrente, mercado)))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/transfers").contentType(MediaType.APPLICATION_JSON).content("""
                {"deAccountId": %d, "paraAccountId": %d, "valor": 300}""".formatted(corrente, poupanca)))
                .andExpect(status().isCreated());
        mvc.perform(get("/api/accounts/" + poupanca)).andExpect(jsonPath("$.saldoAtual").value(300));

        mvc.perform(delete("/api/accounts/" + corrente)).andExpect(status().isNoContent());

        mvc.perform(get("/api/accounts/" + corrente)).andExpect(status().isNotFound());
        // a entrada da transferência sumiu junto: a poupança volta ao saldo inicial
        mvc.perform(get("/api/accounts/" + poupanca)).andExpect(jsonPath("$.saldoAtual").value(0));
        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(poupanca)))
                .andExpect(jsonPath("$.content").isEmpty());
    }

    @Test
    void mudaONomeDoUsuario() throws Exception {
        mvc.perform(patch("/api/auth/me").contentType(MediaType.APPLICATION_JSON).content("""
                {"nome": "  Juliane  "}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nome").value("Juliane"));
        mvc.perform(get("/api/auth/me")).andExpect(jsonPath("$.nome").value("Juliane"));
        mvc.perform(patch("/api/auth/me").contentType(MediaType.APPLICATION_JSON).content("""
                {"nome": " "}"""))
                .andExpect(status().isBadRequest());
    }

    private long conta(String json) throws Exception {
        String body = mvc.perform(post("/api/accounts").contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private ResultActions put(long id, String json) throws Exception {
        return mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/accounts/" + id)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }
}
