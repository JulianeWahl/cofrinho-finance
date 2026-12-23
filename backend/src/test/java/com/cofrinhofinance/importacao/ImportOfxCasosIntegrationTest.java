package com.cofrinhofinance.importacao;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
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
import tools.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;

/**
 * Casos de importação OFX com arquivos fictícios no formato do Banco do Brasil: saldo e ajuste,
 * transferências, fatura de cartão criando o cartão, parcelas, assinaturas, categorias que aprendem,
 * o mesmo extrato em outro formato e "apagar tudo".
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class ImportOfxCasosIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired CategoryRepository categories;
    @Autowired ObjectMapper json;
    @Autowired com.cofrinhofinance.owner.OwnerRepository owners;

    MockMvc mvc;

    @BeforeEach
    void setUp() throws Exception {
        mvc = TestAuth.authenticatedMvc(context);
    }

    @Test
    void saldoDoBancoETransferenciasDaConta() throws Exception {
        long conta = conta("Conta Demo");
        String previa = previa(conta, "demo-conta-outubro.ofx")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itens", hasSize(9)))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*IFOOD.*/)].categoryNome").value("Restaurante"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*UBER.*/)].categoryNome").value("Transporte"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*FARMACIA.*/)].categoryNome").value("Saúde"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*Proventos.*/)].categoryNome").value("Salário"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*Rende Facil.*/)].transferencia").value("Aplicação ou resgate"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*Rende Facil.*/)].oculta").value(true))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /PAGTO CARTAO.*/)].transferencia").value("Pagamento da fatura"))
                // transferências não entram nas saídas: 25,90 + 18,40 + 32,10 + 150 + 80 + 50
                .andExpect(jsonPath("$.resumo.saidas").value(356.40))
                .andReturn().getResponse().getContentAsString();
        assertThat(numero(previa, "$.arquivo.saldoBanco")).isEqualTo(643.60);
        assertThat(numero(previa, "$.saldoCofrinho")).isEqualTo(143.60);

        // depois de importar, o banco diz 643,60 e o cofrinho 143,60 (a conta começou em 0)
        String r = confirmar(conta, null, previa, true).andExpect(status().isOk())
                .andExpect(jsonPath("$.importadas").value(9))
                .andReturn().getResponse().getContentAsString();
        assertThat(numero(r, "$.saldoBanco")).isEqualTo(643.60);
        assertThat(numero(r, "$.saldoCofrinho")).isEqualTo(143.60);

        // "Ajustar saldo": a diferença entra fora dos gastos
        String ajuste = postJson("/api/imports/ajustar-saldo", """
                {"accountId": %d, "saldoBanco": 643.60, "data": "2026-10-31"}""".formatted(conta))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(numero(ajuste, "$.ajuste")).isEqualTo(500.00);
        assertThat(numero(ajuste, "$.saldo")).isEqualTo(643.60);
        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(conta)).param("ocultas", "true")
                        .param("from", "2026-10-31").param("to", "2026-10-31"))
                .andExpect(jsonPath("$.content[?(@.descricao == 'Ajuste de saldo')].oculta").value(true));
        // de novo: já bate
        postJson("/api/imports/ajustar-saldo", """
                {"accountId": %d, "saldoBanco": 643.60, "data": "2026-10-31"}""".formatted(conta))
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void mesmoExtratoEmOutroFormatoNaoDuplica() throws Exception {
        long conta = conta("Conta Demo");
        confirmar(conta, null, previa(conta, "demo-conta-novembro.ofx").andReturn().getResponse().getContentAsString(),
                true).andExpect(jsonPath("$.importadas").value(6));
        // o outro formato troca o FITID de 2 linhas: as duas aparecem como "parecido", nada novo
        previa(conta, "demo-conta-novembro-outro-formato.ofx")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resumo.novos").value(0))
                .andExpect(jsonPath("$.resumo.jaImportados").value(4))
                .andExpect(jsonPath("$.resumo.parecidos").value(2));
    }

    @Test
    void faturaDoCartaoCriaOCartaoLigaOPagamentoELeParcelas() throws Exception {
        long conta = conta("Conta Demo");
        confirmar(conta, null, previa(conta, "demo-conta-outubro.ofx").andReturn().getResponse().getContentAsString(),
                true);

        String previa = previaSemConta("CARTAO_DEMO_VISA-Nov_26.ofx")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cartao").value(true))
                .andExpect(jsonPath("$.novaConta.tipo").value("CARTAO"))
                .andExpect(jsonPath("$.novaConta.nome").value("Cartao Demo Visa"))
                .andExpect(jsonPath("$.novaConta.instituicao").value("Banco Ficticio"))
                .andExpect(jsonPath("$.novaConta.chaveOfx").value("CC:BANCOFICTICIO"))
                .andExpect(jsonPath("$.novaConta.diaVencimento").value(28))
                .andExpect(jsonPath("$.novaConta.diaFechamento").value(18))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /PGTO DEBITO.*/)].transferencia").value("Pagamento da fatura"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /PGTO DEBITO.*/)].outroLado.accountId").value((int) conta))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /LOJA DEMO.*/)].parcela.numero").value(1))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /LOJA DEMO.*/)].parcela.total").value(3))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /LOJA DEMO.*/)].parcela.dataCompra").value("2026-10-18"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /LOJA DEMO.*/)].parcela.base").value("LOJA DEMO CIDADE BR"))
                .andReturn().getResponse().getContentAsString();
        // a dívida antes da fatura: −134,99 − (−54,99 − 60 + 300 − 20) = −300
        assertThat(numero(previa, "$.novaConta.saldoInicial")).isEqualTo(-300.00);

        // sem o limite, não cria
        confirmar(null, Map.of(), previa, true).andExpect(status().isUnprocessableContent());
        String r = confirmar(null, Map.of("limite", 5000), previa, true).andExpect(status().isOk())
                .andExpect(jsonPath("$.importadas").value(4))
                .andExpect(jsonPath("$.transferencias").value(1))
                .andExpect(jsonPath("$.parcelamentos").value(1))
                .andExpect(jsonPath("$.cartao").value(true))
                .andReturn().getResponse().getContentAsString();
        long cartao = ((Number) JsonPath.read(r, "$.accountId")).longValue();

        // compras no cartão, nunca na conta; o pagamento virou transferência dos dois lados
        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(conta)).param("ocultas", "true")
                        .param("from", "2026-10-28").param("to", "2026-10-28"))
                .andExpect(jsonPath("$.content[0].transferId").isNotEmpty())
                .andExpect(jsonPath("$.content[0].oculta").value(false));
        mvc.perform(get("/api/cards/" + cartao)).andExpect(status().isOk())
                .andExpect(jsonPath("$.limite").value(5000));
        // parcelamento com as parcelas 1 (importada), 2 e 3 (previstas)
        mvc.perform(get("/api/installments"))
                .andExpect(jsonPath("$.itens", hasSize(1)))
                .andExpect(jsonPath("$.itens[0].totalParcelas").value(3))
                .andExpect(jsonPath("$.itens[0].accountId").value((int) cartao));

        // fatura seguinte: o arquivo cai no cartão sozinho, a parcela 2 já estava prevista
        String dez = previaSemConta("CARTAO_DEMO_VISA-Dez_26.ofx")
                .andExpect(jsonPath("$.accountId").value((int) cartao))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /LOJA DEMO.*/)].parcela.numero").value(2))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /LOJA DEMO.*/)].parcela.prevista").value(true))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*IFOOD.*/)].categoryNome").value("Restaurante"))
                .andReturn().getResponse().getContentAsString();
        // o banco data o saldo no vencimento (28/12), mas ele é o da fatura fechada em 12/12. A parcela 3
        // prevista para 18/12 não pode entrar na conta, senão o saldo nunca bate.
        assertThat((String) JsonPath.read(dez, "$.arquivo.saldoEm")).isEqualTo("2026-12-12");
        assertThat(numero(dez, "$.saldoCofrinho")).isEqualTo(-204.97);
        String rDez = confirmar(cartao, null, dez, true).andExpect(jsonPath("$.importadas").value(2))
                .andReturn().getResponse().getContentAsString();
        assertThat(numero(rDez, "$.saldoBanco")).isEqualTo(-204.97);
        assertThat(numero(rDez, "$.saldoCofrinho")).isEqualTo(-204.97);
        mvc.perform(get("/api/installments")).andExpect(jsonPath("$.itens", hasSize(1)));
        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(cartao))
                        .param("from", "2026-11-18").param("to", "2026-11-18"))
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].parcelaNumero").value(2))
                .andExpect(jsonPath("$.content[0].valor").value(54.98))
                .andExpect(jsonPath("$.content[0].origem").value("OFX"));

        // reimportar as duas faturas: nada novo
        previaSemConta("CARTAO_DEMO_VISA-Dez_26.ofx").andExpect(jsonPath("$.resumo.novos").value(0));
        previaSemConta("CARTAO_DEMO_VISA-Nov_26.ofx").andExpect(jsonPath("$.resumo.novos").value(0));

        // extrato de conta no cartão, ou fatura na conta: recusa
        previa(cartao, "demo-conta-novembro.ofx").andExpect(status().isUnprocessableContent());
        previa(conta, "CARTAO_DEMO_VISA-Dez_26.ofx").andExpect(status().isUnprocessableContent());
    }

    @Test
    void categoriaCorrigidaEnsinaEAplicaAosAntigos() throws Exception {
        long conta = conta("Conta Demo");
        confirmar(conta, null, previa(conta, "demo-conta-outubro.ofx").andReturn().getResponse().getContentAsString(),
                true);
        long lazer = categoria("Lazer", Tipo.DESPESA);
        String lista = mvc.perform(get("/api/transactions").param("accountId", String.valueOf(conta))
                        .param("from", "2026-10-06").param("to", "2026-10-06"))
                .andReturn().getResponse().getContentAsString();
        long pix = ((Number) JsonPath.read(lista, "$.content[0].id")).longValue();
        mvc.perform(put("/api/transactions/" + pix).contentType(MediaType.APPLICATION_JSON).content("""
                {"accountId": %d, "categoryId": %d, "valor": 150.00, "descricao": "PIX - ENVIADO - 06/10 10:22 Ana Demo",
                 "data": "2026-10-06", "tipo": "DESPESA"}""".formatted(conta, lazer))).andExpect(status().isOk());

        // o outro Pix para a mesma pessoa (15/10) ainda está em Outros: a tela oferece aplicar
        mvc.perform(get("/api/transactions/" + pix + "/mesma-descricao"))
                .andExpect(jsonPath("$.quantidade").value(1))
                .andExpect(jsonPath("$.categoria").value("Lazer"));
        postJson("/api/transactions/" + pix + "/aplicar-categoria", "").andExpect(jsonPath("$.atualizados").value(1));
        mvc.perform(get("/api/transactions/" + pix + "/mesma-descricao")).andExpect(jsonPath("$.quantidade").value(0));
        // Pix para outra pessoa não muda
        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(conta))
                        .param("from", "2026-10-07").param("to", "2026-10-07"))
                .andExpect(jsonPath("$.content[0].categoryNome").value("Outros"));

        // e o próximo extrato já vem com a categoria aprendida
        previa(conta, "demo-conta-novembro.ofx")
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*Ana Demo/)].categoryNome").value("Lazer"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*Ana Demo/)].motivo").value("HISTORICO"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*SUPERMERCADO.*/)].categoryNome").value("Mercado"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*NETFLIX.*/)].categoryNome").value("Assinaturas"));
    }

    @Test
    void assinaturasSaoProcuradasDepoisDeImportar() throws Exception {
        long conta = conta("Conta Demo");
        LocalDate d3 = LocalDate.now().minusDays(1);
        LocalDate d2 = d3.minusDays(31);
        LocalDate d1 = d2.minusDays(31);
        DateTimeFormatter f = DateTimeFormatter.BASIC_ISO_DATE;
        String ofx = new String(ler("demo-assinaturas-modelo.ofx"), StandardCharsets.US_ASCII)
                .replace("{D1}", d1.format(f)).replace("{D2}", d2.format(f)).replace("{D3}", d3.format(f));
        String previa = mvc.perform(multipart("/api/imports/ofx/preview")
                        .file(new MockMultipartFile("arquivo", "assinaturas.ofx", "application/x-ofx",
                                ofx.getBytes(StandardCharsets.US_ASCII)))
                        .param("accountId", String.valueOf(conta)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        // Netflix com 2 cobranças (serviço conhecido) e a academia com 3; a padaria não
        confirmar(conta, null, previa, false).andExpect(status().isOk())
                .andExpect(jsonPath("$.assinaturas", hasSize(2)))
                .andExpect(jsonPath("$.assinaturas[?(@.descricao == 'NETFLIX.COM')].valor").value(39.90))
                .andExpect(jsonPath("$.assinaturas[?(@.descricao == 'ACADEMIA DEMO MENSAL')].valor").value(24.90));
    }

    @Test
    void apagarTudoPedeAPalavraESoApagaOsMeus() throws Exception {
        MockMvc outra = TestAuth.novoUsuario(context, "bruno.demo@exemplo.com");
        outra.perform(post("/api/accounts").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\": \"Conta do Bruno\", \"moeda\": \"BRL\"}")).andExpect(status().isCreated());
        long conta = conta("Conta Demo");
        confirmar(conta, null, previa(conta, "demo-conta-outubro.ofx").andReturn().getResponse().getContentAsString(),
                true);

        postJson("/api/accounts/apagar-tudo", "{\"confirmacao\": \"apagar\"}").andExpect(status().isUnprocessableContent());
        postJson("/api/accounts/apagar-tudo", "{}").andExpect(status().isBadRequest());
        postJson("/api/accounts/apagar-tudo", "{\"confirmacao\": \"APAGAR\"}").andExpect(status().isOk());

        mvc.perform(get("/api/accounts")).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/api/transactions")).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get("/api/categories")).andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThan(0)));
        outra.perform(get("/api/accounts")).andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void pixSemParSoSaiDosGastosSeForParaOProprioTitular() throws Exception {
        owners.findById(TestAuth.adminId(context)).orElseThrow().setNome("Ana Demo Silva");
        long conta = conta("Conta Demo Pix");
        String previa = previa(conta, "demo-conta-pix-e-repetidos.ofx")
                .andExpect(status().isOk())
                // Pix para outra pessoa, sem par em conta sua: gasto normal, visível nos relatórios
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*Bruno Demo.*/)].transferencia").value(nulo()))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*Bruno Demo.*/)].oculta").value(false))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*Bruno Demo.*/)].tipo").value("DESPESA"))
                // mesmo primeiro nome do titular, outro sobrenome: na dúvida, gasto
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*Ana Pereira.*/)].oculta").value(false))
                // Pix recebido de outra pessoa: entrada normal
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*Carla Demo.*/)].transferencia").value(nulo()))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*Carla Demo.*/)].tipo").value("RECEITA"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*Carla Demo.*/)].oculta").value(false))
                // para o próprio nome (cortado pelo banco) e vindo dele: entre suas contas, fora dos gastos
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*ANA DEMO SILV$/)].transferencia").value("Entre suas contas"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*ANA DEMO SILV$/)].oculta").value(true))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /TED RECEBIDA.*/)].transferencia").value("Entre suas contas"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /TED RECEBIDA.*/)].oculta").value(true))
                .andReturn().getResponse().getContentAsString();
        // saídas que contam: 40 (Bruno) + 30 (Ana Pereira) + 8,50 + 8,50 (dois cafés) + 12 (padaria)
        assertThat(numero(previa, "$.resumo.saidas")).isEqualTo(99.00);
        assertThat(numero(previa, "$.resumo.entradas")).isEqualTo(70.00);
    }

    @Test
    void possivelDuplicadoApareceDesmarcadoEPodeSerImportado() throws Exception {
        long conta = conta("Conta Demo Repetidos");
        // a padaria já foi lançada à mão, no mesmo dia e com o mesmo valor
        postJson("/api/transactions", """
                {"accountId": %d, "categoryId": %d, "tipo": "DESPESA", "valor": 12.00,
                 "descricao": "Padaria", "data": "2026-11-11"}"""
                .formatted(conta, categoria("Mercado", Tipo.DESPESA)))
                .andExpect(status().isCreated());

        String previa = previa(conta, "demo-conta-pix-e-repetidos.ofx")
                .andExpect(status().isOk())
                // dois cafés iguais no mesmo dia, com FITIDs diferentes: as duas compras são novas
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*CAFE DEMO.*/)].status", hasSize(2)))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*CAFE DEMO.*/ && @.status == 'NOVO')]", hasSize(2)))
                // a padaria aparece como possível duplicado, com o lançamento que já existe
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*PADARIA.*/)].status").value("PARECIDO"))
                .andExpect(jsonPath("$.itens[?(@.descricao =~ /.*PADARIA.*/)].parecido.data").value("2026-11-11"))
                .andExpect(jsonPath("$.resumo.parecidos").value(1))
                .andReturn().getResponse().getContentAsString();

        // a pessoa marcou o possível duplicado: entra mesmo assim, junto com os novos
        confirmar(conta, null, previa, false, "$.itens[?(@.status == 'NOVO' || @.status == 'PARECIDO')]")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.importadas").value(8));
        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(conta))
                        .param("from", "2026-11-11").param("to", "2026-11-11"))
                .andExpect(jsonPath("$.content", hasSize(2)));
        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(conta))
                        .param("from", "2026-11-10").param("to", "2026-11-10"))
                .andExpect(jsonPath("$.content", hasSize(2)));
    }

    private static org.hamcrest.Matcher<Object> nulo() {
        return org.hamcrest.Matchers.anyOf(org.hamcrest.Matchers.nullValue(),
                org.hamcrest.Matchers.equalTo(java.util.Collections.singletonList(null)));
    }

    // ------------------------------------------------------------------ apoio

    /**
     * Confirma todos os itens NOVO da prévia como a tela faz: com a categoria sugerida, a
     * transferência oculta e ligada ao outro lado, e a parcela. {@code novaConta}: campos extras
     * da conta nova (limite do cartão); null usa a conta {@code accountId}.
     */
    private ResultActions confirmar(Long accountId, Map<String, Object> novaConta, String previa, boolean comSaldo)
            throws Exception {
        return confirmar(accountId, novaConta, previa, comSaldo, "$.itens[?(@.status == 'NOVO')]");
    }

    /** Como o de cima, mas confirma os itens que {@code quais} (JsonPath) escolher: a pessoa marcou estes. */
    private ResultActions confirmar(Long accountId, Map<String, Object> novaConta, String previa, boolean comSaldo,
            String quais) throws Exception {
        List<Map<String, Object>> itens = JsonPath.read(previa, quais);
        List<Map<String, Object>> enviar = new ArrayList<>();
        for (Map<String, Object> i : itens) {
            Map<String, Object> m = new LinkedHashMap<>();
            for (String k : List.of("idExterno", "data", "valor", "tipo", "descricao", "categoryId", "oculta",
                    "descricaoOriginal")) {
                m.put(k, i.get(k));
            }
            @SuppressWarnings("unchecked")
            Map<String, Object> outro = (Map<String, Object>) i.get("outroLado");
            if (outro != null) {
                m.put("outroLadoId", outro.get("id"));
            }
            @SuppressWarnings("unchecked")
            Map<String, Object> p = (Map<String, Object>) i.get("parcela");
            if (p != null) {
                m.put("parcela", Map.of("numero", p.get("numero"), "total", p.get("total"), "base", p.get("base"),
                        "dataCompra", p.get("dataCompra")));
            }
            enviar.add(m);
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("itens", enviar);
        if (novaConta != null) {
            Map<String, Object> n = new LinkedHashMap<>(JsonPath.read(previa, "$.novaConta"));
            n.putAll(novaConta);
            body.put("novaConta", n);
        } else {
            body.put("accountId", accountId);
        }
        if (comSaldo) {
            Object saldo = JsonPath.read(previa, "$.arquivo.saldoBanco");
            body.put("saldoBanco", saldo);
            body.put("saldoEm", JsonPath.read(previa, "$.arquivo.saldoEm"));
        }
        return postJson("/api/imports/ofx/confirm", json.writeValueAsString(body));
    }

    private static double numero(String json, String path) {
        return ((Number) JsonPath.read(json, path)).doubleValue();
    }

    private long categoria(String nome, Tipo tipo) {
        return categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context), nome, tipo)
                .orElseThrow().getId();
    }

    private byte[] ler(String arquivo) throws Exception {
        try (InputStream in = getClass().getResourceAsStream("/ofx/" + arquivo)) {
            return in.readAllBytes();
        }
    }

    private ResultActions previaSemConta(String arquivo) throws Exception {
        return mvc.perform(multipart("/api/imports/ofx/preview")
                .file(new MockMultipartFile("arquivo", arquivo, "application/x-ofx", ler(arquivo))));
    }

    private ResultActions previa(long conta, String arquivo) throws Exception {
        return mvc.perform(multipart("/api/imports/ofx/preview")
                .file(new MockMultipartFile("arquivo", arquivo, "application/x-ofx", ler(arquivo)))
                .param("accountId", String.valueOf(conta)));
    }

    private ResultActions postJson(String url, String body) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private long conta(String nome) throws Exception {
        String body = postJson("/api/accounts", """
                {"nome": "%s", "moeda": "BRL", "saldoInicial": 0}""".formatted(nome))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }
}
