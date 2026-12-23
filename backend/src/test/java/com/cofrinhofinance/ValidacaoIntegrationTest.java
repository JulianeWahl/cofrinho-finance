package com.cofrinhofinance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.category.CategoryRepository;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.config.LimiteDoCorpo;
import com.cofrinhofinance.transaction.Transaction;
import com.cofrinhofinance.transaction.TransactionRepository;
import com.jayway.jsonpath.JsonPath;

/** 21e: limites de entrada pela API (as regras estão em docs/limites.md). */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class ValidacaoIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired CategoryRepository categories;
    @Autowired TransactionRepository transactions;
    @Autowired LimiteDoCorpo limiteDoCorpo;

    MockMvc mvc;
    MockMvc anon;
    long conta;
    long mercado;

    @BeforeEach
    void setUp() throws Exception {
        mvc = TestAuth.authenticatedMvc(context);
        anon = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        String body = postJson("/api/accounts", """
                {"nome": "Conta de teste", "moeda": "BRL", "saldoInicial": 0}""")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        conta = ((Number) JsonPath.read(body, "$.id")).longValue();
        mercado = categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context),
                "Mercado", Tipo.DESPESA).orElseThrow().getId();
    }

    // ------------------------------------------------------------ lançamento

    @Test
    void descricaoAte140() throws Exception {
        lancar("10.00", "a".repeat(140), "2026-12-01").andExpect(status().isCreated());
        lancar("10.00", "a".repeat(141), "2026-12-01")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Dados inválidos."))
                .andExpect(jsonPath("$.errors.descricao").value(Limites.MSG_DESCRICAO));
    }

    @Test
    void valorPositivoDuasCasasAteOMaximo() throws Exception {
        lancar("999999999.99", "ok", "2026-12-01").andExpect(status().isCreated());
        lancar("0", "zero", "2026-12-01").andExpect(jsonPath("$.errors.valor").value(Limites.MSG_VALOR_ZERO));
        lancar("-3", "negativo", "2026-12-01").andExpect(jsonPath("$.errors.valor").value(Limites.MSG_VALOR_ZERO));
        lancar("1.234", "casas", "2026-12-01").andExpect(jsonPath("$.errors.valor").value(Limites.MSG_VALOR_CASAS));
        lancar("1000000000", "grande", "2026-12-01")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.valor").value(Limites.MSG_VALOR_MAXIMO));
    }

    @Test
    void dataDe2000AteUmAnoAFrente() throws Exception {
        lancar("5.00", "antiga", "2000-01-01").andExpect(status().isCreated());
        lancar("5.00", "antes de 2000", "1999-12-31")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.data").value(org.hamcrest.Matchers.startsWith("Escolha uma data entre 2000 e")));
        lancar("5.00", "longe demais", "2099-01-01").andExpect(status().isBadRequest());
    }

    @Test
    void textoComScriptVoltaComoTextoEControlesSaem() throws Exception {
        String body = postJson("/api/transactions", """
                {"accountId": %d, "categoryId": %d, "valor": 1, "descricao": "  <script>alert(1)</script>\\u0000\\u202E  ",
                 "data": "2026-12-01"}""".formatted(conta, mercado))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        // guardado e devolvido como texto (a tela nunca interpreta HTML); controles e espaços somem
        assertThat((String) JsonPath.read(body, "$.descricao")).isEqualTo("<script>alert(1)</script>");
    }

    // ------------------------------------------------------- outros cadastros

    @Test
    void nomesAte60() throws Exception {
        postJson("/api/accounts", """
                {"nome": "%s", "moeda": "BRL"}""".formatted("c".repeat(61)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.nome").value(Limites.MSG_NOME));
        postJson("/api/categories", """
                {"nome": "%s", "tipo": "DESPESA"}""".formatted("c".repeat(61)))
                .andExpect(jsonPath("$.errors.nome").value(Limites.MSG_NOME));
        postJson("/api/potes", """
                {"nome": "%s", "icone": "porquinho", "meta": 100}""".formatted("p".repeat(61)))
                .andExpect(jsonPath("$.errors.nome").value(Limites.MSG_NOME));
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch("/api/auth/me")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"nome\": \"%s\"}".formatted("n".repeat(61))))
                .andExpect(jsonPath("$.errors.nome").value(Limites.MSG_NOME));
    }

    @Test
    void diasDoCartaoDe1a31() throws Exception {
        postJson("/api/accounts", """
                {"nome": "Cartão", "moeda": "BRL", "tipo": "CARTAO", "limite": 1000,
                 "diaFechamento": 0, "diaVencimento": 32}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.diaFechamento").value(Limites.MSG_DIA))
                .andExpect(jsonPath("$.errors.diaVencimento").value(Limites.MSG_DIA));
    }

    @Test
    void parcelasNovasDe2a48() throws Exception {
        parcelar(48).andExpect(status().isCreated());
        parcelar(49).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.parcelas").value(Limites.MSG_PARCELAS));
        parcelar(1).andExpect(jsonPath("$.errors.parcelas").value(Limites.MSG_PARCELAS));
    }

    // ----------------------------------------------------------------- conta

    @Test
    void cadastroEmailSenhaECodigo() throws Exception {
        cadastro("ana@exemplo.com", "x".repeat(65))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.senha").value("A senha pode ter até 64 caracteres."));
        cadastro("ana @exemplo.com", "uma senha boa de 2026").andExpect(jsonPath("$.errors.email").value(Limites.MSG_EMAIL));
        cadastro("a".repeat(250) + "@x.com", "uma senha boa de 2026").andExpect(jsonPath("$.errors.email").value(Limites.MSG_EMAIL));
        anon.perform(post("/api/auth/confirmar-email").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\": \"ana@exemplo.com\", \"codigo\": \"12a456\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.codigo").value(Limites.MSG_CODIGO));
    }

    @Test
    void senhaComEspacoNaPontaNaoEhAlterada() throws Exception {
        // o limpador de texto não mexe em senhas: com espaço na ponta, o login com a senha certa entra
        anon.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\": \"  ADMIN@teste.local \", \"senha\": \" %s\"}".formatted(TestAuth.ADMIN_PASSWORD)))
                .andExpect(status().isUnauthorized());
        anon.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\": \"  ADMIN@teste.local \", \"senha\": \"%s\"}".formatted(TestAuth.ADMIN_PASSWORD)))
                .andExpect(status().isOk());
    }

    // ------------------------------------------------------------------ corpo

    @Test
    void corpoJsonGrandeDemaisDa413() throws Exception {
        MockMvc comFiltro = MockMvcBuilders.webAppContextSetup(context).addFilters(limiteDoCorpo).apply(springSecurity())
                .build();
        String token = JsonPath.read(anon.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\": \"%s\", \"senha\": \"%s\"}".formatted(TestAuth.ADMIN_EMAIL, TestAuth.ADMIN_PASSWORD)))
                .andReturn().getResponse().getContentAsString(), "$.token");
        String enorme = "{\"nome\": \"" + "x".repeat(600 * 1024) + "\", \"moeda\": \"BRL\"}";
        comFiltro.perform(post("/api/accounts").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(enorme))
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.detail").value("Os dados enviados são grandes demais."));
    }

    // ------------------------------------------------------------------- OFX

    @Test
    void ofxGrandeDemaisExtensaoErradaEPngDisfarcado() throws Exception {
        enviar("extrato.ofx", new byte[(int) Limites.OFX_BYTES + 1])
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.startsWith("Arquivo grande demais")));
        enviar("extrato.txt", ofx("<FITID>1", "Padaria").getBytes(StandardCharsets.UTF_8))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.startsWith("Envie um arquivo .ofx")));
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0, 0, 0, 13, 'I', 'H', 'D', 'R'};
        enviar("foto.ofx", png)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value("O arquivo não parece ser um extrato OFX."));
    }

    @Test
    void ofxComDescricaoLongaCortaGuardaOriginalENaoDuplica() throws Exception {
        String longa = "COMPRA NO ESTABELECIMENTO " + "MUITO ".repeat(60) + "COMPRIDO FIM";   // ~400 caracteres
        String arquivo = ofx("<FITID>abc-1", longa) + "\n" + ofx("", longa + " SEM FITID");
        String previa = enviar("extrato.ofx", ofxCompleto(arquivo).getBytes(StandardCharsets.UTF_8))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        List<String> descricoes = JsonPath.read(previa, "$.itens[*].descricao");
        assertThat(descricoes).allSatisfy(d -> assertThat(d).hasSize(140).endsWith("…"));
        List<String> originais = JsonPath.read(previa, "$.itens[*].descricaoOriginal");
        assertThat(originais).allSatisfy(o -> assertThat(o).startsWith("COMPRA NO ESTABELECIMENTO").hasSizeGreaterThan(300));

        String confirmar = confirmacao(previa);
        postJson("/api/imports/ofx/confirm", confirmar).andExpect(jsonPath("$.importadas").value(2));
        List<Transaction> salvas = transactions.findAll().stream()
                .filter(t -> t.getAccount().getId() == conta).toList();
        assertThat(salvas).hasSize(2).allSatisfy(t -> {
            assertThat(t.getDescricao()).hasSize(140).endsWith("…");
            assertThat(t.getDescricaoOriginal()).startsWith("COMPRA NO ESTABELECIMENTO").doesNotContain("…");
        });

        // reimportar o mesmo arquivo: os dois já existem (FITID, ou hash da descrição inteira)
        String denovo = enviar("extrato.ofx", ofxCompleto(arquivo).getBytes(StandardCharsets.UTF_8))
                .andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<Integer>read(denovo, "$.resumo.jaImportados")).isEqualTo(2);
        postJson("/api/imports/ofx/confirm", confirmacao(denovo)).andExpect(jsonPath("$.importadas").value(0));
        assertThat(transactions.findAll().stream().filter(t -> t.getAccount().getId() == conta)).hasSize(2);
    }

    // --------------------------------------------------------------- apoio

    private ResultActions lancar(String valor, String descricao, String data) throws Exception {
        return postJson("/api/transactions", """
                {"accountId": %d, "categoryId": %d, "valor": %s, "descricao": "%s", "data": "%s"}"""
                .formatted(conta, mercado, valor, descricao, data));
    }

    private ResultActions parcelar(int n) throws Exception {
        return postJson("/api/installments", """
                {"accountId": %d, "categoryId": %d, "descricao": "Geladeira", "valorTotal": 4800,
                 "parcelas": %d, "dataCompra": "2026-12-01"}""".formatted(conta, mercado, n));
    }

    private ResultActions cadastro(String email, String senha) throws Exception {
        return anon.perform(post("/api/auth/cadastro").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\": \"Ana Demo\", \"email\": \"%s\", \"senha\": \"%s\"}".formatted(email, senha)));
    }

    private ResultActions enviar(String nome, byte[] bytes) throws Exception {
        return mvc.perform(multipart("/api/imports/ofx/preview")
                .file(new MockMultipartFile("arquivo", nome, "application/octet-stream", bytes))
                .param("accountId", String.valueOf(conta)));
    }

    private static String ofx(String fitid, String memo) {
        return """
                <STMTTRN>
                <TRNTYPE>DEBIT
                <DTPOSTED>20261210
                <TRNAMT>-19.90
                %s
                <MEMO>%s
                </STMTTRN>""".formatted(fitid, memo);
    }

    private static String ofxCompleto(String transacoes) {
        return """
                OFXHEADER:100
                DATA:OFXSGML

                <OFX>
                <BANKMSGSRSV1><STMTTRNRS><STMTRS>
                <CURDEF>BRL
                <BANKACCTFROM><BANKID>0341<ACCTID>999-1</BANKACCTFROM>
                <BANKTRANLIST>
                <DTSTART>20261201
                <DTEND>20261231
                %s
                </BANKTRANLIST>
                </STMTRS></STMTTRNRS></BANKMSGSRSV1>
                </OFX>""".formatted(transacoes);
    }

    /** Monta o corpo da confirmação com tudo da prévia, como a tela faz. */
    private String confirmacao(String previa) {
        List<java.util.Map<String, Object>> itens = JsonPath.read(previa, "$.itens");
        StringBuilder b = new StringBuilder("{\"accountId\": " + conta + ", \"itens\": [");
        for (int i = 0; i < itens.size(); i++) {
            var it = itens.get(i);
            b.append(i == 0 ? "" : ",").append("""
                    {"idExterno": "%s", "data": "%s", "valor": %s, "tipo": "%s", "descricao": "%s",
                     "categoryId": %d, "descricaoOriginal": "%s"}""".formatted(it.get("idExterno"), it.get("data"),
                    it.get("valor"), it.get("tipo"), it.get("descricao"), mercado, it.get("descricaoOriginal")));
        }
        return b.append("]}").toString();
    }

    private ResultActions postJson(String url, String body) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(body));
    }
}
