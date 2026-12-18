package com.cofrinhofinance.importacao;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.InputStream;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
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

/** Importação de extrato OFX: prévia, confirmação, reimportação e lançamentos parecidos. */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class ImportIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired CategoryRepository categories;

    MockMvc mvc;

    @BeforeEach
    void setUp() throws Exception {
        mvc = TestAuth.authenticatedMvc(context);
    }

    @Test
    void previaImportaEReimportarNaoDuplica() throws Exception {
        long conta = conta("Itaú", "0");
        long transporte = categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context), "Transporte", Tipo.DESPESA).orElseThrow().getId();
        // registrado à mão (pelo bot) antes de importar: mesmo valor, um dia depois
        postJson("/api/transactions", """
                {"accountId": %d, "categoryId": %d, "valor": 23.50, "descricao": "uber", "data": "2026-11-16"}"""
                .formatted(conta, transporte)).andExpect(status().isCreated());

        String previa = previa(conta, "conta-itau-1252.ofx")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avisos", hasSize(0)))
                .andExpect(jsonPath("$.arquivo.banco").value("0341"))
                .andExpect(jsonPath("$.itens", hasSize(6)))
                .andExpect(jsonPath("$.resumo.novos").value(5))
                .andExpect(jsonPath("$.resumo.parecidos").value(1))
                .andExpect(jsonPath("$.resumo.jaImportados").value(0))
                // mais recentes primeiro; pagamento de fatura sugerido como oculto
                .andExpect(jsonPath("$.itens[0].descricao").value("PAGAMENTO FATURA CARTAO"))
                .andExpect(jsonPath("$.itens[0].oculta").value(true))
                .andExpect(jsonPath("$.itens[0].tipo").value("DESPESA"))
                .andExpect(jsonPath("$.itens[?(@.descricao == 'SALARIO EMPRESA XYZ')].categoryNome").value("Salário"))
                .andExpect(jsonPath("$.itens[?(@.descricao == 'ALUGUEL NOVEMBRO')].categoryNome").value("Moradia"))
                .andExpect(jsonPath("$.itens[?(@.status == 'PARECIDO')].parecido.descricao").value("uber"))
                .andReturn().getResponse().getContentAsString();

        // o cofrinho bate com o banco: 0 − 23,50 (manual) + 6500 − 1800 − 45,90 − 23,50 − 2206,38 = 2400,72
        org.assertj.core.api.Assertions.assertThat(((Number) JsonPath.read(previa, "$.saldoCofrinho")).doubleValue())
                .isEqualTo(2400.72);
        org.assertj.core.api.Assertions.assertThat(((Number) JsonPath.read(previa, "$.arquivo.saldoBanco")).doubleValue())
                .isEqualTo(2400.72);

        // importa só os novos (o parecido fica de fora, como a tela faz por padrão)
        List<Map<String, Object>> itens = JsonPath.read(previa, "$.itens[?(@.status == 'NOVO')]");
        String body = """
                {"accountId": %d, "itens": [%s]}""".formatted(conta, String.join(",", itens.stream().map(i -> """
                {"idExterno": "%s", "data": "%s", "valor": %s, "tipo": "%s", "descricao": "%s", "categoryId": %s,
                 "oculta": %s}""".formatted(i.get("idExterno"), i.get("data"), i.get("valor"), i.get("tipo"),
                i.get("descricao"), i.get("categoryId"), i.get("oculta"))).toList()));
        postJson("/api/imports/ofx/confirm", body)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.importadas").value(5))
                .andExpect(jsonPath("$.jaExistiam").value(0));

        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(conta)).param("from", "2026-11-01")
                        .param("to", "2026-11-30").param("ocultas", "true"))
                .andExpect(jsonPath("$.totalElements").value(6))
                .andExpect(jsonPath("$.content[?(@.descricao == 'PAGAMENTO FATURA CARTAO')].oculta").value(true))
                .andExpect(jsonPath("$.content[?(@.descricao == 'SALARIO EMPRESA XYZ')].origem").value("OFX"));

        // mesmo arquivo de novo: tudo já importado
        previa(conta, "conta-itau-1252.ofx")
                .andExpect(jsonPath("$.resumo.novos").value(0))
                .andExpect(jsonPath("$.resumo.jaImportados").value(5))
                .andExpect(jsonPath("$.resumo.parecidos").value(1));
        // e confirmar de novo (clique duplo) não duplica
        postJson("/api/imports/ofx/confirm", body)
                .andExpect(jsonPath("$.importadas").value(0))
                .andExpect(jsonPath("$.jaExistiam").value(5));
    }

    @Test
    void avisaContaErradaERecusaArquivoInvalido() throws Exception {
        long conta = conta("Itaú", "0");
        previa(conta, "cartao-nubank-utf8.ofx")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avisos[0]").value(org.hamcrest.Matchers.containsString("cartão de crédito")))
                .andExpect(jsonPath("$.itens[?(@.descricao == 'Carrefour Pinheiros')].categoryNome").value("Mercado"));

        mvc.perform(multipart("/api/imports/ofx/preview").file(new MockMultipartFile("arquivo", "x.csv", "text/csv",
                        "a;b\n1;2".getBytes())).param("accountId", String.valueOf(conta)))
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void confirmarRecusaIdForjadoEContaDeOutro() throws Exception {
        long conta = conta("Itaú", "0");
        long mercado = categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context), "Mercado", Tipo.DESPESA).orElseThrow().getId();
        postJson("/api/imports/ofx/confirm", """
                {"accountId": %d, "itens": [{"idExterno": "pluggy:abc", "data": "2026-11-01", "valor": 10,
                 "tipo": "DESPESA", "descricao": "x", "categoryId": %d}]}""".formatted(conta, mercado))
                .andExpect(status().isUnprocessableContent());
        postJson("/api/imports/ofx/confirm", """
                {"accountId": 999999, "itens": [{"idExterno": "ofx:1", "data": "2026-11-01", "valor": 10,
                 "tipo": "DESPESA", "descricao": "x", "categoryId": %d}]}""".formatted(mercado))
                .andExpect(status().isNotFound());
        // tipo que não bate com a categoria
        postJson("/api/imports/ofx/confirm", """
                {"accountId": %d, "itens": [{"idExterno": "ofx:1", "data": "2026-11-01", "valor": 10,
                 "tipo": "RECEITA", "descricao": "x", "categoryId": %d}]}""".formatted(conta, mercado))
                .andExpect(status().isUnprocessableContent());
    }

    private ResultActions previa(long conta, String arquivo) throws Exception {
        byte[] bytes;
        try (InputStream in = getClass().getResourceAsStream("/ofx/" + arquivo)) {
            bytes = in.readAllBytes();
        }
        return mvc.perform(multipart("/api/imports/ofx/preview")
                .file(new MockMultipartFile("arquivo", arquivo, "application/x-ofx", bytes))
                .param("accountId", String.valueOf(conta)));
    }

    private ResultActions postJson(String url, String body) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private long conta(String nome, String saldoInicial) throws Exception {
        String body = postJson("/api/accounts", """
                {"nome": "%s", "moeda": "BRL", "saldoInicial": %s}""".formatted(nome, saldoInicial))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }
}
