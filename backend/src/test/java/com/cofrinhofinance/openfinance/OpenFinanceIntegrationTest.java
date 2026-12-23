package com.cofrinhofinance.openfinance;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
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

/** Open Finance com uma Pluggy de mentira: conectar, ligar contas, sincronizar sem duplicar, desconectar. */
@SpringBootTest(properties = {"app.pluggy.client-id=teste", "app.pluggy.client-secret=teste"})
@ActiveProfiles("test")
@Import({TestcontainersConfig.class, OpenFinanceIntegrationTest.FakeConfig.class})
@Transactional
class OpenFinanceIntegrationTest {

    @TestConfiguration
    static class FakeConfig {
        @Bean
        @Primary
        FakePluggy fakePluggy() {
            return new FakePluggy();
        }
    }

    /** Banco de testes: uma conta corrente e um cartão. */
    static class FakePluggy implements PluggyApi {
        final List<Transaction> corrente = new ArrayList<>();
        final List<Transaction> cartao = new ArrayList<>();
        final List<String> apagados = new ArrayList<>();
        final List<Investment> investimentos = new ArrayList<>();
        boolean investimentosFalham;
        String status = "UPDATED";

        @Override
        public String connectToken(String itemId) {
            return itemId == null ? "token-novo" : "token-" + itemId;
        }

        @Override
        public Item item(String itemId) {
            if (!itemId.startsWith("item-")) {
                throw new com.cofrinhofinance.common.NotFoundException("A Pluggy não encontrou este recurso.");
            }
            return new Item(itemId, "Pluggy Bank", status, "SUCCESS", null);
        }

        @Override
        public List<Account> accounts(String itemId) {
            return List.of(
                    new Account("acc-corrente", "BANK", "CHECKING_ACCOUNT", "Conta Corrente", "0001/12345-0", "BRL",
                            new BigDecimal("1500.00")),
                    new Account("acc-cartao", "CREDIT", "CREDIT_CARD", "Mastercard Black", "1234", "BRL",
                            new BigDecimal("-503.10")));
        }

        @Override
        public List<Transaction> transactions(String accountId, LocalDate from, LocalDate to) {
            List<Transaction> fonte = accountId.equals("acc-corrente") ? corrente : cartao;
            return fonte.stream().filter(t -> !t.data().isBefore(from) && !t.data().isAfter(to)).toList();
        }

        @Override
        public List<Investment> investments(String itemId) {
            if (investimentosFalham) {
                throw new com.cofrinhofinance.common.BusinessException("A Pluggy respondeu com erro 500.");
            }
            return List.copyOf(investimentos);
        }

        @Override
        public void refresh(String itemId) {
        }

        @Override
        public void delete(String itemId) {
            apagados.add(itemId);
        }
    }

    @Autowired WebApplicationContext context;
    @Autowired FakePluggy fake;
    @Autowired CategoryRepository categories;
    @Autowired java.time.Clock clock;

    MockMvc mvc;
    LocalDate hoje;

    @BeforeEach
    void setUp() throws Exception {
        mvc = TestAuth.authenticatedMvc(context);
        hoje = LocalDate.now(clock);
        fake.corrente.clear();
        fake.cartao.clear();
        fake.investimentos.clear();
        fake.investimentosFalham = false;
        fake.status = "UPDATED";
    }

    @Test
    void conectaLigaSincronizaSemDuplicarEDesconecta() throws Exception {
        long corrente = conta("""
                {"nome": "Itaú", "moeda": "BRL", "saldoInicial": 0}""");
        long cartao = conta("""
                {"nome": "Black", "moeda": "BRL", "tipo": "CARTAO", "limite": 5000, "diaFechamento": 3, "diaVencimento": 10}""");
        long mercado = categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context), "Mercado", Tipo.DESPESA).orElseThrow().getId();

        mvc.perform(get("/api/open-finance"))
                .andExpect(jsonPath("$.configurado").value(true))
                .andExpect(jsonPath("$.conexoes", hasSize(0)));
        postJson("/api/open-finance/connect-token", "{}").andExpect(jsonPath("$.accessToken").value("token-novo"));

        // item que a Pluggy não conhece
        postJson("/api/open-finance/conexoes", """
                {"itemId": "nao-existe-123"}""").andExpect(status().isNotFound());

        String conexao = postJson("/api/open-finance/conexoes", """
                {"itemId": "item-abc-123"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.banco").value("Pluggy Bank"))
                .andExpect(jsonPath("$.contas", hasSize(2)))
                .andReturn().getResponse().getContentAsString();
        long conexaoId = ((Number) JsonPath.read(conexao, "$.id")).longValue();
        long contaBancoCorrente = id(conexao, "Conta Corrente");
        long contaBancoCartao = id(conexao, "Mastercard Black");

        // cartão do banco não liga numa conta corrente do cofrinho (e vice-versa)
        putJson("/api/open-finance/contas/" + contaBancoCartao, "{\"accountId\": %d}".formatted(corrente))
                .andExpect(status().isUnprocessableContent());
        putJson("/api/open-finance/contas/" + contaBancoCorrente, "{\"accountId\": %d}".formatted(corrente))
                .andExpect(status().isOk());
        putJson("/api/open-finance/contas/" + contaBancoCartao, "{\"accountId\": %d}".formatted(cartao))
                .andExpect(status().isOk());
        // a mesma conta do cofrinho não recebe de duas contas do banco
        putJson("/api/open-finance/contas/" + contaBancoCartao, "{\"accountId\": %d}".formatted(corrente))
                .andExpect(status().is4xxClientError());

        // já lançado pelo bot: não pode duplicar
        postJson("/api/transactions", """
                {"accountId": %d, "categoryId": %d, "valor": 187.43, "descricao": "mercado", "data": "%s"}"""
                .formatted(cartao, mercado, hoje.minusDays(5))).andExpect(status().isCreated());

        fake.corrente.add(tx("t1", "SALARIO EMPRESA", "6500.00", hoje.minusDays(10), "CREDIT", "POSTED"));
        fake.corrente.add(tx("t2", "UBER *TRIP", "-23.50", hoje.minusDays(3), "DEBIT", "POSTED"));
        fake.corrente.add(tx("t3", "PIX PENDENTE", "-10.00", hoje, "DEBIT", "PENDING"));
        // cartão: a Pluggy pode mandar compra com sinal positivo; o tipo DEBIT é o que vale
        fake.cartao.add(tx("c1", "Carrefour", "187.43", hoje.minusDays(4), "DEBIT", "POSTED"));
        fake.cartao.add(tx("c2", "Netflix.com", "55.90", hoje.minusDays(2), "DEBIT", "POSTED"));
        fake.cartao.add(tx("c3", "Pagamento recebido", "2206.38", hoje.minusDays(1), "CREDIT", "POSTED"));
        // compra em dólar num cartão em reais: não entra convertida por conta própria
        fake.cartao.add(new PluggyApi.Transaction("c4", "AMAZON US", new BigDecimal("30.00"), hoje.minusDays(1),
                "DEBIT", "POSTED", "USD"));

        postJson("/api/open-finance/conexoes/" + conexaoId + "/sincronizar", "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.importadas").value(4))
                .andExpect(jsonPath("$.avisos[?(@ =~ /1 lançamento de .Mastercard Black. veio em outra moeda.*/)]")
                        .isNotEmpty())
                .andExpect(jsonPath("$.contas[?(@.nome == 'Mastercard Black')].parecidas").value(1));

        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(cartao)).param("ocultas", "true"))
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[?(@.descricao == 'Netflix.com')].categoryNome").value("Assinaturas"))
                .andExpect(jsonPath("$.content[?(@.descricao == 'Netflix.com')].origem").value("PLUGGY"))
                .andExpect(jsonPath("$.content[?(@.descricao == 'Pagamento recebido')].oculta").value(true));
        mvc.perform(get("/api/accounts/" + corrente)).andExpect(jsonPath("$.saldoAtual").value(6476.5));

        // de novo: nada novo; o que entrou depois chega
        fake.corrente.add(tx("t4", "IFOOD", "-45.90", hoje, "DEBIT", "POSTED"));
        postJson("/api/open-finance/conexoes/" + conexaoId + "/sincronizar", "")
                .andExpect(jsonPath("$.importadas").value(1));

        mvc.perform(get("/api/open-finance"))
                .andExpect(jsonPath("$.conexoes[0].ultimaSync").isNotEmpty())
                .andExpect(jsonPath("$.conexoes[0].contas[?(@.nome == 'Conta Corrente')].accountNome").value("Itaú"));

        mvc.perform(delete("/api/open-finance/conexoes/" + conexaoId)).andExpect(status().isNoContent());
        org.assertj.core.api.Assertions.assertThat(fake.apagados).containsExactly("item-abc-123");
        // os lançamentos importados continuam
        mvc.perform(get("/api/accounts/" + corrente)).andExpect(jsonPath("$.saldoAtual").value(6430.6));
    }

    @Test
    void trazOsInvestimentosDoBancoSemPerderAReserva() throws Exception {
        String conexao = postJson("/api/open-finance/conexoes", """
                {"itemId": "item-inv-1"}""").andReturn().getResponse().getContentAsString();
        long conexaoId = ((Number) JsonPath.read(conexao, "$.id")).longValue();
        fake.investimentos.add(new PluggyApi.Investment("inv-cdb", "CDB Pluggy", "FIXED_INCOME", "CDB", "BRL",
                new BigDecimal("10500.50"), new BigDecimal("10000"), hoje.minusYears(1), hoje.plusDays(30),
                "110% do CDI", "ACTIVE"));
        fake.investimentos.add(new PluggyApi.Investment("inv-tesouro", "Tesouro Selic 2029", "FIXED_INCOME", "TREASURY",
                "BRL", new BigDecimal("2000"), null, null, null, null, "ACTIVE"));
        fake.investimentos.add(new PluggyApi.Investment("inv-resgatado", "LCI antiga", "FIXED_INCOME", "LCI", "BRL",
                new BigDecimal("0"), null, null, null, null, "TOTAL_WITHDRAWAL"));

        postJson("/api/open-finance/conexoes/" + conexaoId + "/sincronizar", "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.investimentos").value(2));
        String lista = mvc.perform(get("/api/investimentos"))
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].nome").value("CDB Pluggy"))
                .andExpect(jsonPath("$[0].origem").value("PLUGGY"))
                .andExpect(jsonPath("$[0].tipo").value("RENDA_FIXA"))
                .andExpect(jsonPath("$[0].banco").value("Pluggy Bank"))
                .andExpect(jsonPath("$[0].taxa").value("110% do CDI"))
                .andExpect(jsonPath("$[1].tipo").value("TESOURO"))
                .andReturn().getResponse().getContentAsString();
        long cdb = ((Number) JsonPath.read(lista, "$[0].id")).longValue();

        // o que vem do banco não se edita pelo app
        putJson("/api/investimentos/" + cdb, """
                {"nome": "x", "tipo": "OUTRO", "moeda": "BRL", "valor": 1}""")
                .andExpect(status().isUnprocessableContent());
        mvc.perform(delete("/api/investimentos/" + cdb)).andExpect(status().isUnprocessableContent());

        putJson("/api/patrimonio/reserva", """
                {"metaMeses": 6, "contaIds": [], "investimentoIds": [%d]}""".formatted(cdb)).andExpect(status().isOk());

        // próxima sincronização: o CDB rendeu, o Tesouro foi resgatado (sumiu); a reserva continua marcada
        fake.investimentos.clear();
        fake.investimentos.add(new PluggyApi.Investment("inv-cdb", "CDB Pluggy", "FIXED_INCOME", "CDB", "BRL",
                new BigDecimal("10600"), new BigDecimal("10000"), hoje.minusYears(1), hoje.plusDays(30),
                "110% do CDI", "ACTIVE"));
        postJson("/api/open-finance/conexoes/" + conexaoId + "/sincronizar", "")
                .andExpect(jsonPath("$.investimentos").value(1));
        mvc.perform(get("/api/investimentos"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].valor").value(10600.0))
                .andExpect(jsonPath("$[0].reserva").value(true));

        // se a Pluggy falha nos investimentos, os lançamentos seguem e os investimentos ficam como estavam
        fake.investimentosFalham = true;
        postJson("/api/open-finance/conexoes/" + conexaoId + "/sincronizar", "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.investimentos").doesNotExist())
                .andExpect(jsonPath("$.avisos[?(@ =~ /.*investimentos.*/)]").isNotEmpty());
        mvc.perform(get("/api/investimentos")).andExpect(jsonPath("$", hasSize(1)));

        // desconectar o banco leva junto os investimentos que vieram dele
        mvc.perform(delete("/api/open-finance/conexoes/" + conexaoId)).andExpect(status().isNoContent());
        mvc.perform(get("/api/investimentos")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void avisaQuandoOBancoPedeLoginDeNovo() throws Exception {
        String conexao = postJson("/api/open-finance/conexoes", """
                {"itemId": "item-xyz-999"}""").andReturn().getResponse().getContentAsString();
        long conexaoId = ((Number) JsonPath.read(conexao, "$.id")).longValue();
        fake.status = "LOGIN_ERROR";
        postJson("/api/open-finance/conexoes/" + conexaoId + "/sincronizar", "")
                .andExpect(jsonPath("$.avisos[0]").value(org.hamcrest.Matchers.containsString("Reconecte")))
                .andExpect(jsonPath("$.avisos[1]").value(org.hamcrest.Matchers.containsString("Nenhuma conta ligada")));
        postJson("/api/open-finance/connect-token", "{\"conexaoId\": %d}".formatted(conexaoId))
                .andExpect(jsonPath("$.accessToken").value("token-item-xyz-999"));
    }

    private static PluggyApi.Transaction tx(String id, String desc, String valor, LocalDate data, String tipo,
            String status) {
        return new PluggyApi.Transaction(id, desc, new BigDecimal(valor), data, tipo, status, "BRL");
    }

    private static long id(String conexao, String nome) {
        List<Number> ids = JsonPath.read(conexao, "$.contas[?(@.nome == '" + nome + "')].id");
        return ids.get(0).longValue();
    }

    private long conta(String json) throws Exception {
        String body = postJson("/api/accounts", json).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private ResultActions postJson(String url, String body) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions putJson(String url, String body) throws Exception {
        return mvc.perform(put(url).contentType(MediaType.APPLICATION_JSON).content(body));
    }
}
