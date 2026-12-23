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
        // fatura de cartão numa conta corrente: recusa (as compras iriam para a conta)
        previa(conta, "cartao-nubank-utf8.ofx")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.containsString("fatura de um cartão")));
        previaSemConta("cartao-nubank-utf8.ofx")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.novaConta.tipo").value("CARTAO"))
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

    @Test
    void ofxEmEuroSemEscolherContaCriaAContaEmEuro() throws Exception {
        // sem accountId: a moeda vem do CURDEF do arquivo
        String previa = previaSemConta("conta-euro-ficticia.ofx")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accountId").doesNotExist())
                .andExpect(jsonPath("$.moeda").value("EUR"))
                .andExpect(jsonPath("$.novaConta.nome").value("Conta em euro Banco Exemplo"))
                .andExpect(jsonPath("$.novaConta.moeda").value("EUR"))
                .andExpect(jsonPath("$.novaConta.instituicao").value("Banco Exemplo"))
                .andExpect(jsonPath("$.resumo.novos").value(3))
                .andExpect(jsonPath("$.avisos", hasSize(0)))
                .andReturn().getResponse().getContentAsString();
        // saldo inicial faz bater com o banco: 1649 − (1200 − 38,40 − 12,60) = 500
        org.assertj.core.api.Assertions.assertThat(((Number) JsonPath.read(previa, "$.novaConta.saldoInicial")).doubleValue())
                .isEqualTo(500.0);

        List<Map<String, Object>> itens = JsonPath.read(previa, "$.itens");
        String body = """
                {"novaConta": {"nome": "Conta em euro Banco Exemplo", "moeda": "EUR", "saldoInicial": 500,
                 "instituicao": "Banco Exemplo", "chaveOfx": "9999:EU-0001"}, "itens": [%s]}""".formatted(String.join(",", itens.stream().map(i -> """
                {"idExterno": "%s", "data": "%s", "valor": %s, "tipo": "%s", "descricao": "%s", "categoryId": %s}"""
                .formatted(i.get("idExterno"), i.get("data"), i.get("valor"), i.get("tipo"), i.get("descricao"),
                        i.get("categoryId"))).toList()));
        postJson("/api/imports/ofx/confirm", body).andExpect(status().isOk()).andExpect(jsonPath("$.importadas").value(3));

        mvc.perform(get("/api/accounts"))
                .andExpect(jsonPath("$[?(@.nome == 'Conta em euro Banco Exemplo')].moeda").value("EUR"))
                .andExpect(jsonPath("$[?(@.nome == 'Conta em euro Banco Exemplo')].saldoAtual").value(1649.0));

        // o mesmo arquivo de novo, sem escolher: usa a conta que já existe e não duplica
        previaSemConta("conta-euro-ficticia.ofx")
                .andExpect(jsonPath("$.novaConta").doesNotExist())
                .andExpect(jsonPath("$.accountNome").value("Conta em euro Banco Exemplo"))
                .andExpect(jsonPath("$.resumo.jaImportados").value(3));
    }

    @Test
    void contaDoArquivoPropoeCartaoEConfirmarSemContaRecusa() throws Exception {
        // fatura de cartão sem conta escolhida: a prévia propõe criar o cartão
        previaSemConta("cartao-nubank-utf8.ofx").andExpect(status().isOk())
                .andExpect(jsonPath("$.novaConta.tipo").value("CARTAO"))
                .andExpect(jsonPath("$.novaConta.chaveOfx").value("CC:NUBANK-CC"));
        postJson("/api/imports/ofx/confirm", """
                {"itens": [{"idExterno": "ofx:1", "data": "2026-11-01", "valor": 10, "tipo": "DESPESA",
                 "descricao": "x", "categoryId": 1}]}""").andExpect(status().isUnprocessableContent());
    }

    @Test
    void mesmaContaDoBancoComOutroNomeCaiNaContaCertaSemDuplicar() throws Exception {
        // 1º arquivo: cria a conta, ligada a 9999:EU-0001
        String previa = previaSemConta("conta-euro-ficticia.ofx")
                .andExpect(jsonPath("$.arquivo.chave").value("9999:EU-0001"))
                .andExpect(jsonPath("$.novaConta.chaveOfx").value("9999:EU-0001"))
                .andReturn().getResponse().getContentAsString();
        confirmarNovaConta(previa);

        // 2º arquivo: o banco mudou de nome ("NU PAGAMENTOS"), mesmo BANKID + ACCTID
        byte[] renomeado = new String(ler("conta-euro-ficticia.ofx"), java.nio.charset.StandardCharsets.ISO_8859_1)
                .replace("<ORG>Banco Exemplo", "<ORG>NU PAGAMENTOS")
                .getBytes(java.nio.charset.StandardCharsets.ISO_8859_1);
        mvc.perform(multipart("/api/imports/ofx/preview")
                        .file(new MockMultipartFile("arquivo", "nu.ofx", "application/x-ofx", renomeado)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.novaConta").doesNotExist())
                .andExpect(jsonPath("$.accountNome").value("Conta em euro Banco Exemplo"))
                .andExpect(jsonPath("$.resumo.novos").value(0))
                .andExpect(jsonPath("$.resumo.jaImportados").value(3));
        mvc.perform(get("/api/accounts"))
                .andExpect(jsonPath("$[?(@.moeda == 'EUR')]", hasSize(1)));

        // outro ACCTID com o mesmo nome de banco: é outra conta (o nome não decide), e o nome sugerido não repete
        byte[] outra = new String(ler("conta-euro-ficticia.ofx"), java.nio.charset.StandardCharsets.ISO_8859_1)
                .replace("<ACCTID>EU-0001", "<ACCTID>EU-0002")
                .getBytes(java.nio.charset.StandardCharsets.ISO_8859_1);
        mvc.perform(multipart("/api/imports/ofx/preview")
                        .file(new MockMultipartFile("arquivo", "outra.ofx", "application/x-ofx", outra)))
                .andExpect(jsonPath("$.novaConta.nome").value("Conta em euro Banco Exemplo 2"))
                .andExpect(jsonPath("$.novaConta.chaveOfx").value("9999:EU-0002"));
    }

    @Test
    void escolherContaExistenteLigaAContaDoBanco() throws Exception {
        long conta = postConta("Minha conta europeia", "EUR");
        String previa = previaSemConta("conta-euro-ficticia.ofx").andReturn().getResponse().getContentAsString();
        // na prévia, "usar uma conta existente": refaz com a conta escolhida e confirma levando a chave
        previa(conta, "conta-euro-ficticia.ofx").andExpect(jsonPath("$.accountId").value(conta));
        List<Map<String, Object>> itens = JsonPath.read(previa, "$.itens");
        postJson("/api/imports/ofx/confirm", """
                {"accountId": %d, "chaveOfx": "9999:EU-0001", "itens": [%s]}""".formatted(conta, itensJson(itens)))
                .andExpect(status().isOk());
        // da próxima vez, sem escolher nada, cai nela
        previaSemConta("conta-euro-ficticia.ofx")
                .andExpect(jsonPath("$.accountId").value(conta))
                .andExpect(jsonPath("$.novaConta").doesNotExist());
    }

    private void confirmarNovaConta(String previa) throws Exception {
        List<Map<String, Object>> itens = JsonPath.read(previa, "$.itens");
        Map<String, Object> nova = JsonPath.read(previa, "$.novaConta");
        postJson("/api/imports/ofx/confirm", """
                {"novaConta": {"nome": "%s", "moeda": "%s", "saldoInicial": %s, "instituicao": "%s", "chaveOfx": "%s"},
                 "itens": [%s]}""".formatted(nova.get("nome"), nova.get("moeda"), nova.get("saldoInicial"),
                nova.get("instituicao"), nova.get("chaveOfx"), itensJson(itens)))
                .andExpect(status().isOk());
    }

    private static String itensJson(List<Map<String, Object>> itens) {
        return String.join(",", itens.stream().map(i -> """
                {"idExterno": "%s", "data": "%s", "valor": %s, "tipo": "%s", "descricao": "%s", "categoryId": %s}"""
                .formatted(i.get("idExterno"), i.get("data"), i.get("valor"), i.get("tipo"), i.get("descricao"),
                        i.get("categoryId"))).toList());
    }

    private byte[] ler(String arquivo) throws Exception {
        try (InputStream in = getClass().getResourceAsStream("/ofx/" + arquivo)) {
            return in.readAllBytes();
        }
    }

    private long postConta(String nome, String moeda) throws Exception {
        String body = postJson("/api/accounts", """
                {"nome": "%s", "moeda": "%s", "saldoInicial": 0}""".formatted(nome, moeda))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private ResultActions previaSemConta(String arquivo) throws Exception {
        byte[] bytes;
        try (InputStream in = getClass().getResourceAsStream("/ofx/" + arquivo)) {
            bytes = in.readAllBytes();
        }
        return mvc.perform(multipart("/api/imports/ofx/preview")
                .file(new MockMultipartFile("arquivo", arquivo, "application/x-ofx", bytes)));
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
