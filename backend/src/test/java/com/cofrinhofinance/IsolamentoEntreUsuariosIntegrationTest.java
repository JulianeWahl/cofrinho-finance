package com.cofrinhofinance;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.openfinance.BankConnection;
import com.cofrinhofinance.openfinance.BankConnectionAccount;
import com.cofrinhofinance.openfinance.BankConnectionRepository;
import com.cofrinhofinance.owner.OwnerRepository;
import com.jayway.jsonpath.JsonPath;

/**
 * Multiusuário: o usuário B não vê, não altera e não usa nada do usuário A.
 * Tudo de outra pessoa responde 404, como se não existisse (não dá nem para saber que existe).
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class IsolamentoEntreUsuariosIntegrationTest {

    /** Marca nos nomes de A: nenhuma resposta para B pode conter isto. */
    static final String SEGREDO = "SegredoDaA";

    @Autowired WebApplicationContext context;
    @Autowired OwnerRepository owners;
    @Autowired BankConnectionRepository conexoes;

    MockMvc a;
    MockMvc b;

    long contaA;
    long cartaoA;
    long categoriaA;
    long grupoA;
    long transacaoA;
    String transferenciaA;
    long parcelamentoA;
    long assinaturaA;
    long conexaoA;
    long contaDoBancoA;

    long contaB;
    long categoriaB;

    @BeforeEach
    void dadosDeA() throws Exception {
        a = TestAuth.authenticatedMvc(context);
        b = TestAuth.novoUsuario(context, "b@teste.local");

        contaA = id(a, post("/api/accounts"), """
                {"nome": "Conta %s", "moeda": "BRL", "saldoInicial": 1000}""".formatted(SEGREDO));
        long poupancaA = id(a, post("/api/accounts"), """
                {"nome": "Poupança %s", "moeda": "BRL", "tipo": "POUPANCA"}""".formatted(SEGREDO));
        cartaoA = id(a, post("/api/accounts"), """
                {"nome": "Cartão %s", "moeda": "BRL", "tipo": "CARTAO", "limite": 5000,
                 "diaFechamento": 3, "diaVencimento": 10}""".formatted(SEGREDO));
        grupoA = id(a, post("/api/categories"), """
                {"nome": "Grupo %s", "tipo": "DESPESA"}""".formatted(SEGREDO));
        categoriaA = id(a, post("/api/categories"), """
                {"nome": "Sub %s", "parentId": %d}""".formatted(SEGREDO, grupoA));
        transacaoA = id(a, post("/api/transactions"), """
                {"accountId": %d, "categoryId": %d, "valor": 42.5, "descricao": "Compra %s"}"""
                .formatted(contaA, categoriaA, SEGREDO));
        transferenciaA = JsonPath.read(a.perform(json(post("/api/transfers"), """
                {"deAccountId": %d, "paraAccountId": %d, "valor": 100, "descricao": "Guardar %s"}"""
                .formatted(contaA, poupancaA, SEGREDO))).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");
        parcelamentoA = id(a, post("/api/installments"), """
                {"accountId": %d, "categoryId": %d, "descricao": "TV %s", "valorTotal": 1200, "parcelas": 10}"""
                .formatted(cartaoA, categoriaA, SEGREDO));
        assinaturaA = id(a, post("/api/subscriptions"), """
                {"accountId": %d, "categoryId": %d, "descricao": "Streaming %s", "valor": 39.9,
                 "proximaCobranca": "2030-01-10"}"""
                .formatted(cartaoA, categoriaA, SEGREDO));

        // conexão bancária de A (direto no banco: a Pluggy não está configurada nos testes)
        BankConnection c = new BankConnection(owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow(),
                "item-" + SEGREDO, "Banco " + SEGREDO, "UPDATED");
        BankConnectionAccount conta = new BankConnectionAccount(c, "pluggy-" + SEGREDO);
        conta.atualizar("Conta do banco " + SEGREDO, "123", "BANK", "BRL", null);
        c.getContas().add(conta);
        conexaoA = conexoes.saveAndFlush(c).getId();
        contaDoBancoA = c.getContas().getFirst().getId();

        contaB = id(b, post("/api/accounts"), """
                {"nome": "Conta da B", "moeda": "BRL"}""");
        categoriaB = JsonPath.<Number>read(b.perform(get("/api/categories").param("tipo", "DESPESA"))
                .andReturn().getResponse().getContentAsString(), "$[0].id").longValue();
    }

    @Test
    void bNaoVeNadaDeANasListas() throws Exception {
        for (String url : new String[] {"/api/accounts", "/api/categories", "/api/categories/tree", "/api/transactions",
                "/api/transactions/totals", "/api/installments", "/api/subscriptions", "/api/cards", "/api/open-finance",
                "/api/insights", "/api/analytics/summary", "/api/analytics/by-category", "/api/analytics/monthly",
                "/api/analytics/heatmap", "/api/analytics/spending-pace", "/api/analytics/daily-balance",
                "/api/analytics/category-comparison"}) {
            b.perform(get(url)).andExpect(content().string(not(containsString(SEGREDO))));
        }
        // e o que B vê de verdade é só o dele
        b.perform(get("/api/accounts")).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].nome").value("Conta da B"));
        b.perform(get("/api/transactions")).andExpect(jsonPath("$.totalElements").value(0));
        b.perform(get("/api/transactions/totals")).andExpect(content().string(not(containsString("42.5"))));
        // B tem as categorias padrão dele, com os mesmos nomes, mas outros ids
        b.perform(get("/api/categories/tree")).andExpect(content().string(containsString("Mercado")))
                .andExpect(content().string(not(containsString("\"id\":" + categoriaA + ","))));
    }

    @Test
    void bNaoAbreNadaDeAPeloId() throws Exception {
        for (String url : new String[] {"/api/accounts/" + contaA, "/api/accounts/" + cartaoA,
                "/api/transactions/" + transacaoA, "/api/transfers/" + transferenciaA, "/api/cards/" + cartaoA,
                "/api/cards/" + cartaoA + "/invoice", "/api/cards/" + cartaoA + "/invoices"}) {
            b.perform(get(url)).andExpect(status().isNotFound());
        }
        // filtros com o id de A também não vazam nada
        for (String url : new String[] {"/api/transactions?accountId=" + contaA, "/api/transactions?categoryId=" + categoriaA,
                "/api/transactions/totals?accountId=" + contaA, "/api/analytics/summary?accountId=" + contaA,
                "/api/analytics/by-category?accountId=" + contaA, "/api/analytics/monthly?accountId=" + contaA,
                "/api/analytics/heatmap?accountId=" + contaA, "/api/insights?accountId=" + contaA}) {
            b.perform(get(url)).andExpect(content().string(not(containsString(SEGREDO))))
                    .andExpect(content().string(not(containsString("42.5"))));
        }
    }

    @Test
    void bNaoAlteraNemApagaNadaDeA() throws Exception {
        naoAcha(json(put("/api/accounts/" + contaA), """
                {"nome": "Hackeada", "moeda": "BRL"}"""));
        naoAcha(delete("/api/accounts/" + contaA));
        naoAcha(json(patch("/api/categories/" + categoriaA), """
                {"nome": "Hackeada"}"""));
        naoAcha(delete("/api/categories/" + categoriaA));
        naoAcha(json(put("/api/transactions/" + transacaoA), """
                {"accountId": %d, "categoryId": %d, "valor": 1}""".formatted(contaB, categoriaB)));
        naoAcha(json(patch("/api/transactions/" + transacaoA + "/oculta"), """
                {"oculta": true}"""));
        naoAcha(delete("/api/transactions/" + transacaoA));
        naoAcha(json(put("/api/transfers/" + transferenciaA), """
                {"deAccountId": %d, "paraAccountId": %d, "valor": 1}""".formatted(contaB, contaB)));
        naoAcha(delete("/api/transfers/" + transferenciaA));
        naoAcha(delete("/api/installments/" + parcelamentoA));
        naoAcha(json(put("/api/subscriptions/" + assinaturaA), """
                {"accountId": %d, "categoryId": %d, "descricao": "x", "valor": 1,
                 "proximaCobranca": "2030-01-10"}""".formatted(contaB, categoriaB)));
        naoAcha(json(patch("/api/subscriptions/" + assinaturaA + "/ignorada"), """
                {"ignorada": true}"""));
        naoAcha(delete("/api/subscriptions/" + assinaturaA));
        naoAcha(json(put("/api/open-finance/contas/" + contaDoBancoA), """
                {"accountId": %d}""".formatted(contaB)));
        naoAcha(delete("/api/open-finance/conexoes/" + conexaoA));
        naoAcha(post("/api/open-finance/conexoes/" + conexaoA + "/sincronizar"));

        // tudo de A continua igual
        a.perform(get("/api/accounts/" + contaA)).andExpect(jsonPath("$.nome").value("Conta " + SEGREDO));
        a.perform(get("/api/transactions/" + transacaoA)).andExpect(jsonPath("$.valor").value(42.5))
                .andExpect(jsonPath("$.oculta").value(false));
        a.perform(get("/api/transfers/" + transferenciaA)).andExpect(status().isOk());
        a.perform(get("/api/categories/tree")).andExpect(content().string(containsString("Sub " + SEGREDO)));
        a.perform(get("/api/installments")).andExpect(content().string(containsString("TV " + SEGREDO)));
        a.perform(get("/api/subscriptions")).andExpect(content().string(containsString("Streaming " + SEGREDO)));
    }

    @Test
    void bNaoUsaContaNemCategoriaDeANosSeusLancamentos() throws Exception {
        naoAcha(json(post("/api/transactions"), """
                {"accountId": %d, "categoryId": %d, "valor": 10}""".formatted(contaA, categoriaB)));
        naoAcha(json(post("/api/transactions"), """
                {"accountId": %d, "categoryId": %d, "valor": 10}""".formatted(contaB, categoriaA)));
        naoAcha(json(post("/api/transfers"), """
                {"deAccountId": %d, "paraAccountId": %d, "valor": 10}""".formatted(contaB, contaA)));
        naoAcha(json(post("/api/transfers"), """
                {"deAccountId": %d, "paraAccountId": %d, "valor": 10}""".formatted(contaA, contaB)));
        naoAcha(json(post("/api/installments"), """
                {"accountId": %d, "categoryId": %d, "descricao": "x", "valorTotal": 100, "parcelas": 2}"""
                .formatted(contaB, categoriaA)));
        naoAcha(json(post("/api/subscriptions"), """
                {"accountId": %d, "categoryId": %d, "descricao": "x", "valor": 10,
                 "proximaCobranca": "2030-01-10"}""".formatted(contaA, categoriaB)));
        naoAcha(json(post("/api/categories"), """
                {"nome": "Dentro do grupo da A", "parentId": %d}""".formatted(grupoA)));
        naoAcha(json(post("/api/imports/ofx/confirm"), """
                {"accountId": %d, "itens": [{"idExterno": "ofx:1", "data": "2026-12-01", "valor": 10,
                 "tipo": "DESPESA", "categoryId": %d}]}""".formatted(contaA, categoriaB)));
        naoAcha(multipart("/api/imports/ofx/preview").file(new MockMultipartFile("arquivo", "x.ofx",
                "application/octet-stream", "OFXHEADER:100".getBytes(StandardCharsets.UTF_8)))
                .param("accountId", String.valueOf(contaA)));

        // na importação, a categoria de A no lugar da de B é recusada
        b.perform(json(post("/api/imports/ofx/confirm"), """
                {"accountId": %d, "itens": [{"idExterno": "ofx:1", "data": "2026-12-01", "valor": 10,
                 "tipo": "DESPESA", "categoryId": %d}]}""".formatted(contaB, categoriaA)))
                .andExpect(status().is4xxClientError());
        b.perform(get("/api/transactions")).andExpect(jsonPath("$.totalElements").value(0));
    }

    // ------------------------------------------------------------------ apoio

    private void naoAcha(RequestBuilder req) throws Exception {
        b.perform(req).andExpect(status().isNotFound());
    }

    private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder req, String body) {
        return req.contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private static long id(MockMvc mvc, MockHttpServletRequestBuilder req, String body) throws Exception {
        ResultActions r = mvc.perform(json(req, body)).andExpect(status().isCreated());
        return JsonPath.<Number>read(r.andReturn().getResponse().getContentAsString(), "$.id").longValue();
    }
}
