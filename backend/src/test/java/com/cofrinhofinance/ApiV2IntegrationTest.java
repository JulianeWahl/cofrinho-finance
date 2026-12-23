package com.cofrinhofinance;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;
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
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.card.CicloFatura;
import com.cofrinhofinance.category.CategoryRepository;
import com.cofrinhofinance.common.Tipo;
import com.jayway.jsonpath.JsonPath;

/**
 * API da etapa 10: transferências, busca e totais, transações ocultas,
 * categorias em árvore, parcelamentos, assinaturas, cartões/faturas, novas
 * análises e insights.
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class ApiV2IntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired CategoryRepository categories;
    @Autowired com.cofrinhofinance.account.AccountRepository accountsRepo;
    @Autowired com.cofrinhofinance.recurring.RecurringPaymentRepository subscriptionsRepo;
    @Autowired java.time.Clock clock;

    MockMvc mvc;
    LocalDate hoje;
    long mercado;
    long restaurante;
    long alimentacao;
    long salario;

    @BeforeEach
    void setUp() throws Exception {
        mvc = TestAuth.authenticatedMvc(context);
        hoje = LocalDate.now(clock);
        mercado = cat("Mercado", Tipo.DESPESA);
        restaurante = cat("Restaurante", Tipo.DESPESA);
        alimentacao = cat("Alimentação", Tipo.DESPESA);
        salario = cat("Salário", Tipo.RECEITA);
    }

    private long cat(String nome, Tipo tipo) {
        return categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context), nome, tipo).orElseThrow().getId();
    }

    // ----------------------------------------------------------- transferências

    @Test
    void transferenciaMesmaMoedaEditaEApagaAsDuasPernas() throws Exception {
        long conta = conta("Corrente", "BRL", "1000");
        long poupanca = conta("Poupança", "BRL", "0");

        String body = postJson("/api/transfers", """
                {"deAccountId": %d, "paraAccountId": %d, "valor": 300, "descricao": "Guardar"}"""
                .formatted(conta, poupanca))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.saida.tipo").value("DESPESA"))
                .andExpect(jsonPath("$.entrada.tipo").value("RECEITA"))
                .andExpect(jsonPath("$.entrada.valor").value(300))
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(body, "$.id");
        long saidaId = ((Number) JsonPath.read(body, "$.saida.id")).longValue();

        saldo(conta, 700);
        saldo(poupanca, 300);

        // perna de transferência não se edita como transação comum
        mvc.perform(put("/api/transactions/" + saidaId).contentType(MediaType.APPLICATION_JSON).content("""
                        {"accountId": %d, "categoryId": %d, "valor": 1}""".formatted(conta, mercado)))
                .andExpect(status().isUnprocessableContent());

        mvc.perform(put("/api/transfers/" + id).contentType(MediaType.APPLICATION_JSON).content("""
                        {"deAccountId": %d, "paraAccountId": %d, "valor": 250}""".formatted(conta, poupanca)))
                .andExpect(status().isOk());
        saldo(conta, 750);
        mvc.perform(get("/api/transfers/" + id)).andExpect(jsonPath("$.saida.valor").value(250));

        // transferência fica fora do resumo de entradas/saídas
        mvc.perform(get("/api/analytics/summary").param("accountId", String.valueOf(conta)))
                .andExpect(jsonPath("$.totalSaidas").value(0));

        mvc.perform(delete("/api/transfers/" + id)).andExpect(status().isNoContent());
        saldo(conta, 1000);
        saldo(poupanca, 0);
    }

    @Test
    void transferenciaEntreMoedasExigeValorDestino() throws Exception {
        long brl = conta("Nubank", "BRL", "1000");
        long eur = conta("Wise", "EUR", "0");

        postJson("/api/transfers", """
                {"deAccountId": %d, "paraAccountId": %d, "valor": 600}""".formatted(brl, eur))
                .andExpect(status().isUnprocessableContent());
        postJson("/api/transfers", """
                {"deAccountId": %d, "paraAccountId": %d, "valor": 600, "valorDestino": 100}""".formatted(brl, brl))
                .andExpect(status().isUnprocessableContent());
        postJson("/api/transfers", """
                {"deAccountId": %d, "paraAccountId": %d, "valor": 600, "valorDestino": 100}""".formatted(brl, eur))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.entrada.moeda").value("EUR"))
                .andExpect(jsonPath("$.entrada.valor").value(100));
        saldo(brl, 400);
        saldo(eur, 100);
    }

    // ------------------------------------------------ busca, totais e ocultas

    @Test
    void buscaSemAcentoTotaisEOcultas() throws Exception {
        long conta = conta("Corrente", "BRL", "0");
        transacao(conta, salario, "RECEITA", "5000", "Salário", hoje);
        long padaria = transacao(conta, mercado, "DESPESA", "30", "Padaria São João", hoje);
        transacao(conta, restaurante, "DESPESA", "70", "Almoço", hoje);

        mvc.perform(get("/api/transactions").param("q", "sao joao"))
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].descricao").value("Padaria São João"));
        // a busca também olha o nome da categoria
        mvc.perform(get("/api/transactions").param("q", "RESTAURANTE"))
                .andExpect(jsonPath("$.content", hasSize(1)));
        // filtrar pelo grupo traz as subcategorias
        mvc.perform(get("/api/transactions").param("categoryId", String.valueOf(alimentacao)))
                .andExpect(jsonPath("$.content", hasSize(2)));

        long wise = conta("Wise", "EUR", "0");
        transacao(wise, mercado, "DESPESA", "12", "Lidl", hoje);
        mvc.perform(get("/api/transactions").param("moeda", "EUR"))
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].moeda").value("EUR"));
        mvc.perform(get("/api/transactions/totals").param("moeda", "BRL"))
                .andExpect(jsonPath("$.porMoeda", hasSize(1)))
                .andExpect(jsonPath("$.porMoeda[0].despesas").value(100));

        mvc.perform(get("/api/transactions/totals").param("accountId", String.valueOf(conta)))
                .andExpect(jsonPath("$.porMoeda[0].moeda").value("BRL"))
                .andExpect(jsonPath("$.porMoeda[0].quantidade").value(3))
                .andExpect(jsonPath("$.porMoeda[0].receitas").value(5000))
                .andExpect(jsonPath("$.porMoeda[0].despesas").value(100))
                .andExpect(jsonPath("$.porMoeda[0].resultado").value(4900));

        mvc.perform(patch("/api/transactions/" + padaria + "/oculta").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"oculta\": true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.oculta").value(true));
        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(conta)))
                .andExpect(jsonPath("$.content", hasSize(2)));
        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(conta)).param("ocultas", "true"))
                .andExpect(jsonPath("$.content", hasSize(3)));
        saldo(conta, 4900);   // oculta continua no saldo
    }

    // -------------------------------------------------------------- categorias

    @Test
    void categoriasEmArvore() throws Exception {
        String grupo = postJson("/api/categories", """
                {"nome": "Pets", "tipo": "DESPESA", "icone": "cachorro", "cor": "amarelo"}""")
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long pets = ((Number) JsonPath.read(grupo, "$.id")).longValue();

        String sub = postJson("/api/categories", """
                {"nome": "Ração", "parentId": %d}""".formatted(pets))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipo").value("DESPESA"))
                .andExpect(jsonPath("$.parentId").value(pets))
                .andReturn().getResponse().getContentAsString();
        long racao = ((Number) JsonPath.read(sub, "$.id")).longValue();

        postJson("/api/categories", """
                {"nome": "ração", "parentId": %d}""".formatted(pets))
                .andExpect(status().isConflict());

        mvc.perform(get("/api/categories/tree").param("tipo", "DESPESA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.nome == 'Pets')].subcategorias[0].nome").value("Ração"))
                .andExpect(jsonPath("$[?(@.nome == 'Alimentação')].subcategorias[*].nome", hasItem("Mercado")));

        mvc.perform(patch("/api/categories/" + racao).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\": \"Ração e petiscos\", \"icone\": \"gato\", \"cor\": \"rosa\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nome").value("Ração e petiscos"))
                .andExpect(jsonPath("$.icone").value("gato"))
                .andExpect(jsonPath("$.cor").value("rosa"));
        // só ícones e cores da lista (emoji solto não entra mais)
        mvc.perform(patch("/api/categories/" + racao).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"icone\": \"🦴\"}"))
                .andExpect(status().is4xxClientError());
        mvc.perform(patch("/api/categories/" + racao).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cor\": \"#ff0000\"}"))
                .andExpect(status().is4xxClientError());

        long conta = conta("Corrente", "BRL", "0");
        long t = transacao(conta, racao, "DESPESA", "90", "Petshop", hoje);
        mvc.perform(delete("/api/categories/" + racao)).andExpect(status().isConflict());
        mvc.perform(delete("/api/categories/" + pets)).andExpect(status().isConflict());   // tem subcategoria
        mvc.perform(delete("/api/transactions/" + t)).andExpect(status().isNoContent());
        mvc.perform(delete("/api/categories/" + racao)).andExpect(status().isNoContent());
        mvc.perform(delete("/api/categories/" + pets)).andExpect(status().isNoContent());
    }

    // ----------------------------------------------------------- parcelamentos

    @Test
    void parcelamentoGeraUmaDespesaPorMes() throws Exception {
        long conta = conta("Nubank", "BRL", "0");
        LocalDate compra = hoje.minusMonths(1);
        String body = postJson("/api/installments", """
                {"accountId": %d, "categoryId": %d, "descricao": "Fone", "valorTotal": 100, "parcelas": 3,
                 "dataCompra": "%s"}""".formatted(conta, mercado, compra))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.totalParcelas").value(3))
                .andExpect(jsonPath("$.valorParcela").value(33.33))
                .andExpect(jsonPath("$.parcelasPagas").value(2))
                .andExpect(jsonPath("$.valorPago").value(66.66))
                .andExpect(jsonPath("$.status").value("ATIVO"))
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(body, "$.id")).longValue();

        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(conta)).param("ocultas", "true"))
                .andExpect(jsonPath("$.content", hasSize(3)))
                .andExpect(jsonPath("$.content[0].parcelaNumero").value(3))
                .andExpect(jsonPath("$.content[0].totalParcelas").value(3))
                .andExpect(jsonPath("$.content[0].valor").value(33.34));

        mvc.perform(get("/api/installments"))
                .andExpect(jsonPath("$.itens[?(@.id == %d)].descricao".formatted(id)).value("Fone"))
                .andExpect(jsonPath("$.resumos[0].emAndamento").value(1));

        mvc.perform(delete("/api/installments/" + id)).andExpect(status().isNoContent());
        mvc.perform(get("/api/transactions").param("accountId", String.valueOf(conta)))
                .andExpect(jsonPath("$.content", hasSize(0)));
    }

    @Test
    void parcelaFuturaNaoMexeNoSaldoDeHojeMasOcupaOLimite() throws Exception {
        String body = postJson("/api/accounts", """
                {"nome": "Roxinho", "moeda": "BRL", "tipo": "CARTAO", "limite": 1000,
                 "diaFechamento": 10, "diaVencimento": 20}""")
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long cartao = ((Number) JsonPath.read(body, "$.id")).longValue();
        postJson("/api/installments", """
                {"accountId": %d, "categoryId": %d, "descricao": "TV", "valorTotal": 300, "parcelas": 3,
                 "dataCompra": "%s"}""".formatted(cartao, mercado, hoje))
                .andExpect(status().isCreated());

        // hoje só a 1ª parcela aconteceu; o limite já está tomado pelas três
        mvc.perform(get("/api/accounts/" + cartao))
                .andExpect(jsonPath("$.saldoAtual").value(-100))
                .andExpect(jsonPath("$.limiteDisponivel").value(700));
        mvc.perform(get("/api/accounts"))
                .andExpect(jsonPath("$[?(@.id == %d)].saldoAtual".formatted(cartao)).value(-100.0))
                .andExpect(jsonPath("$[?(@.id == %d)].limiteDisponivel".formatted(cartao)).value(700.0));
        // as próximas faturas já mostram as parcelas programadas
        mvc.perform(get("/api/cards/" + cartao + "/invoices").param("meses", "1").param("futuras", "2"))
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0].status").value("ABERTA"))
                .andExpect(jsonPath("$[1].total").value(100))
                .andExpect(jsonPath("$[2].total").value(100));
        mvc.perform(get("/api/cards/" + cartao))
                .andExpect(jsonPath("$.saldoAtual").value(-100))
                .andExpect(jsonPath("$.usado").value(300))
                .andExpect(jsonPath("$.disponivel").value(700));
    }

    // -------------------------------------------------------------- assinaturas

    @Test
    void assinaturaVinculaCobrancaNova() throws Exception {
        long conta = conta("Nubank", "BRL", "0");
        String body = postJson("/api/subscriptions", """
                {"accountId": %d, "categoryId": %d, "descricao": "Netflix", "valor": 55.90,
                 "proximaCobranca": "%s"}""".formatted(conta, mercado, hoje))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.valorMensal").value(55.90))
                .andExpect(jsonPath("$.ativo").value(true))
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(body, "$.id")).longValue();

        transacao(conta, mercado, "DESPESA", "57.90", "NETFLIX.COM", hoje);

        mvc.perform(get("/api/subscriptions"))
                .andExpect(jsonPath("$.itens[0].id").value(id))
                .andExpect(jsonPath("$.itens[0].pagamentos").value(1))
                .andExpect(jsonPath("$.itens[0].proximaCobranca").value(hoje.plusMonths(1).toString()))
                .andExpect(jsonPath("$.resumos[0].ativas").value(1));

        mvc.perform(delete("/api/subscriptions/" + id)).andExpect(status().isNoContent());
    }

    @Test
    void detectaAssinaturaPeloHistorico() throws Exception {
        long conta = conta("Nubank", "BRL", "0");
        for (int i = 3; i >= 1; i--) {
            transacao(conta, mercado, "DESPESA", "21.90", "Spotify", hoje.minusMonths(i));
        }
        for (int i = 0; i < 4; i++) {
            transacao(conta, mercado, "DESPESA", "35", "Uber", hoje.minusDays(i * 3L));
        }

        mvc.perform(post("/api/subscriptions/detect"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.criadas", hasSize(1)))
                .andExpect(jsonPath("$.criadas[0].descricao").value("Spotify"))
                .andExpect(jsonPath("$.criadas[0].detectada").value(true))
                .andExpect(jsonPath("$.criadas[0].pagamentos").value(3));

        // rodar de novo não duplica
        mvc.perform(post("/api/subscriptions/detect"))
                .andExpect(jsonPath("$.criadas", hasSize(0)));

        // "não é assinatura": sai dos totais e a detecção não recria
        long spotify = ((Number) JsonPath.read(mvc.perform(get("/api/subscriptions"))
                .andReturn().getResponse().getContentAsString(), "$.itens[0].id")).longValue();
        mvc.perform(patch("/api/subscriptions/" + spotify + "/ignorada").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ignorada\": true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ignorada").value(true))
                .andExpect(jsonPath("$.ativo").value(false));
        mvc.perform(get("/api/subscriptions")).andExpect(jsonPath("$.resumos", hasSize(0)));
        mvc.perform(post("/api/subscriptions/detect")).andExpect(jsonPath("$.criadas", hasSize(0)));
        transacao(conta, mercado, "DESPESA", "21.90", "Spotify", hoje);
        mvc.perform(get("/api/subscriptions")).andExpect(jsonPath("$.itens[0].pagamentos").value(3));

        mvc.perform(patch("/api/subscriptions/" + spotify + "/ignorada").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ignorada\": false}"))
                .andExpect(jsonPath("$.ativo").value(true))
                .andExpect(jsonPath("$.ignorada").value(false));
        mvc.perform(get("/api/subscriptions")).andExpect(jsonPath("$.resumos[0].ativas").value(1));
    }

    @Test
    void buscaTiraDaListaContaFixaQueElaMesmaTinhaDetectado() throws Exception {
        long conta = conta("Corrente", "BRL", "0");
        var account = accountsRepo.findById(conta).orElseThrow();
        var categoria = categories.findById(mercado).orElseThrow();
        // detectada por uma versão antiga da busca, que ainda achava que aluguel era assinatura
        subscriptionsRepo.save(new com.cofrinhofinance.recurring.RecurringPayment(account, categoria, "Aluguel",
                new java.math.BigDecimal("1800"), com.cofrinhofinance.recurring.Periodicidade.MENSAL, hoje.plusDays(5), true));
        // criada à mão pelo usuário: fica como está
        subscriptionsRepo.save(new com.cofrinhofinance.recurring.RecurringPayment(account, categoria, "Condomínio",
                new java.math.BigDecimal("600"), com.cofrinhofinance.recurring.Periodicidade.MENSAL, hoje.plusDays(5), false));

        mvc.perform(post("/api/subscriptions/detect"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.retiradas", hasSize(1)))
                .andExpect(jsonPath("$.retiradas[0]").value("Aluguel"));
        mvc.perform(get("/api/subscriptions"))
                .andExpect(jsonPath("$.itens[?(@.descricao == 'Aluguel')].ignorada").value(true))
                .andExpect(jsonPath("$.itens[?(@.descricao == 'Condomínio')].ignorada").value(false))
                .andExpect(jsonPath("$.itens[?(@.descricao == 'Condomínio')].ativo").value(true));

        // "é assinatura, sim": a escolha do usuário vale, e a busca não tira de novo
        long aluguel = ((Number) JsonPath.<List<Object>>read(mvc.perform(get("/api/subscriptions"))
                .andReturn().getResponse().getContentAsString(), "$.itens[?(@.descricao == 'Aluguel')].id").getFirst()).longValue();
        mvc.perform(patch("/api/subscriptions/" + aluguel + "/ignorada").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ignorada\": false}"))
                .andExpect(jsonPath("$.ativo").value(true))
                .andExpect(jsonPath("$.detectada").value(false));
        mvc.perform(post("/api/subscriptions/detect")).andExpect(jsonPath("$.retiradas", hasSize(0)));
        mvc.perform(get("/api/subscriptions"))
                .andExpect(jsonPath("$.itens[?(@.descricao == 'Aluguel')].ativo").value(true));
    }

    // ------------------------------------------------------------------ cartões

    @Test
    void cartaoComFaturaDoMes() throws Exception {
        String body = postJson("/api/accounts", """
                {"nome": "Roxinho", "moeda": "BRL", "tipo": "CARTAO", "limite": 1000,
                 "diaFechamento": 10, "diaVencimento": 20}""")
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long cartao = ((Number) JsonPath.read(body, "$.id")).longValue();
        transacao(cartao, mercado, "DESPESA", "250", "Mercado", hoje);

        CicloFatura ciclo = CicloFatura.daCompra(hoje, 10, 20);

        mvc.perform(get("/api/cards"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(cartao))
                .andExpect(jsonPath("$[0].usado").value(250))
                .andExpect(jsonPath("$[0].disponivel").value(750))
                .andExpect(jsonPath("$[0].percentualUsado").value(25))
                .andExpect(jsonPath("$[0].faturaAtual.mes").value(ciclo.mes().toString()))
                .andExpect(jsonPath("$[0].faturaAtual.total").value(250));

        mvc.perform(get("/api/cards/" + cartao + "/invoice").param("mes", ciclo.mes().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fatura.vencimento").value(ciclo.vencimento().toString()))
                .andExpect(jsonPath("$.transacoes", hasSize(1)));

        mvc.perform(get("/api/cards/" + cartao + "/invoices").param("meses", "6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(6)));

        long corrente = conta("Corrente", "BRL", "0");
        mvc.perform(get("/api/cards/" + corrente)).andExpect(status().isUnprocessableContent());
    }

    // ------------------------------------------------- análises novas e insights

    @Test
    void analisesNovasEInsights() throws Exception {
        long conta = conta("Corrente", "BRL", "0");
        long wise = conta("Wise", "EUR", "0");
        YearMonth mes = YearMonth.from(hoje);
        LocalDate d1 = mes.atDay(1);
        transacao(conta, salario, "RECEITA", "5000", "Salário", d1);
        transacao(conta, mercado, "DESPESA", "300", "Mercado", d1);
        transacao(conta, restaurante, "DESPESA", "100", "Jantar", d1);
        transacao(conta, mercado, "DESPESA", "100", "Mercado", mes.minusMonths(1).atDay(1));
        transacao(wise, mercado, "DESPESA", "10", "Lidl", d1);

        // duas moedas sem escolher uma: erro claro
        mvc.perform(get("/api/analytics/heatmap")).andExpect(status().isUnprocessableContent());

        mvc.perform(get("/api/analytics/spending-pace").param("moeda", "BRL").param("mes", mes.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.moeda").value("BRL"))
                .andExpect(jsonPath("$.totalAtual").value(400))
                .andExpect(jsonPath("$.totalAnterior").value(100))
                .andExpect(jsonPath("$.dias", hasSize(mes.lengthOfMonth())));

        mvc.perform(get("/api/analytics/heatmap").param("moeda", "EUR")
                        .param("from", d1.toString()).param("to", mes.atEndOfMonth().toString()))
                .andExpect(jsonPath("$.total").value(10))
                .andExpect(jsonPath("$.diasDaSemana", hasSize(7)));

        mvc.perform(get("/api/analytics/category-comparison").param("accountId", String.valueOf(conta))
                        .param("mes", mes.toString()))
                .andExpect(jsonPath("$.categorias[0].nome").value("Mercado"))
                .andExpect(jsonPath("$.categorias[0].atual").value(300))
                .andExpect(jsonPath("$.categorias[0].anterior").value(100));

        mvc.perform(get("/api/analytics/by-category").param("accountId", String.valueOf(conta))
                        .param("from", d1.toString()).param("to", mes.atEndOfMonth().toString())
                        .param("nivel", "GRUPO"))
                .andExpect(jsonPath("$.nivel").value("GRUPO"))
                .andExpect(jsonPath("$.categorias", hasSize(1)))
                .andExpect(jsonPath("$.categorias[0].nome").value("Alimentação"))
                .andExpect(jsonPath("$.categorias[0].total").value(400))
                .andExpect(jsonPath("$.categorias[0].subcategorias", hasSize(2)));

        mvc.perform(get("/api/insights").param("moeda", "BRL"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.moeda").value("BRL"))
                .andExpect(jsonPath("$.mes").value(mes.toString()))
                .andExpect(jsonPath("$.destaque.titulo", notNullValue()))
                .andExpect(jsonPath("$.insights[*].codigo", hasItem("CATEGORIA_EM_ALTA")));
        mvc.perform(get("/api/insights")).andExpect(status().isUnprocessableContent());
    }

    // ------------------------------------------------------------------- apoio

    private ResultActions postJson(String url, String json) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private long conta(String nome, String moeda, String saldoInicial) throws Exception {
        String body = postJson("/api/accounts", """
                {"nome": "%s", "moeda": "%s", "saldoInicial": %s}""".formatted(nome, moeda, saldoInicial))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private long transacao(long conta, long categoria, String tipo, String valor, String descricao, LocalDate data)
            throws Exception {
        String body = postJson("/api/transactions", """
                {"accountId": %d, "categoryId": %d, "tipo": "%s", "valor": %s, "descricao": "%s", "data": "%s"}"""
                .formatted(conta, categoria, tipo, valor, descricao, data))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private void saldo(long conta, double esperado) throws Exception {
        mvc.perform(get("/api/accounts/" + conta)).andExpect(jsonPath("$.saldoAtual").value(esperado));
    }
}
