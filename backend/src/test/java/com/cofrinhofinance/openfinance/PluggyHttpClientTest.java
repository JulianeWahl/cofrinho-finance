package com.cofrinhofinance.openfinance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.config.AppProperties;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/** O cliente contra um servidor local que responde como a API da Pluggy (formatos da documentação). */
class PluggyHttpClientTest {

    HttpServer server;
    PluggyHttpClient client;
    final List<String> chamadas = new CopyOnWriteArrayList<>();
    final AtomicInteger auths = new AtomicInteger();
    volatile boolean expirarChave;

    @BeforeEach
    void setUp() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", this::responder);
        server.start();
        String base = "http://127.0.0.1:" + server.getAddress().getPort();
        AppProperties props = new AppProperties(ZoneId.of("America/Sao_Paulo"), null, null, null, null,
                new AppProperties.Pluggy("client-id", "client-secret", base, true), null, null, null, null, null);
        client = new PluggyHttpClient(props);
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    private void responder(HttpExchange ex) throws IOException {
        String path = ex.getRequestURI().getRawPath();
        String query = ex.getRequestURI().getRawQuery();
        chamadas.add(ex.getRequestMethod() + " " + path + (query == null ? "" : "?" + query));
        String chave = ex.getRequestHeaders().getFirst("X-API-KEY");
        if (path.equals("/auth")) {
            String body = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            if (!body.contains("\"clientSecret\":\"client-secret\"")) {
                enviar(ex, 401, "{\"message\":\"invalid\"}");
                return;
            }
            enviar(ex, 200, "{\"apiKey\":\"chave-" + auths.incrementAndGet() + "\"}");
            return;
        }
        if (chave == null || (expirarChave && chave.equals("chave-1"))) {
            enviar(ex, 403, "{\"message\":\"expired\"}");
            return;
        }
        switch (path) {
            case "/connect_token" -> enviar(ex, 200, "{\"accessToken\":\"tok-123\"}");
            case "/items/item-1" -> enviar(ex, 200, """
                    {"id":"item-1","connector":{"id":2,"name":"Pluggy Bank","isSandbox":true},"status":"UPDATED",
                     "executionStatus":"SUCCESS","error":null,"createdAt":"2026-12-01T10:00:00.000Z"}""");
            case "/items/sumiu" -> enviar(ex, 404, "{\"message\":\"not found\"}");
            case "/accounts" -> enviar(ex, 200, """
                    {"total":2,"totalPages":1,"page":1,"results":[
                      {"id":"a1","type":"BANK","subtype":"CHECKING_ACCOUNT","name":"Conta Corrente","marketingName":null,
                       "number":"0001/12345-0","balance":1209.5,"currencyCode":"BRL","itemId":"item-1","bankData":{}},
                      {"id":"a2","type":"CREDIT","subtype":"CREDIT_CARD","name":"Mastercard","marketingName":"Black",
                       "number":"1234","balance":-503.1,"currencyCode":"BRL","itemId":"item-1","creditData":{"creditLimit":5000}}]}""");
            case "/v2/transactions" -> {
                if (query.contains("after=cur%3D2")) {
                    enviar(ex, 200, """
                            {"results":[{"id":"t3","description":"","descriptionRaw":"PIX RECEBIDO","amount":100,
                              "date":"2026-11-03T00:00:00.000Z","type":"CREDIT","status":"POSTED","currencyCode":"BRL"}],
                             "next":null}""");
                } else {
                    enviar(ex, 200, """
                            {"results":[
                              {"id":"t1","description":"Uber","amount":-23.5,"date":"2026-11-01T00:00:00.000Z","type":"DEBIT",
                               "status":"POSTED","currencyCode":"BRL","category":"Transporte","balance":10},
                              {"id":"t2","description":"Salario","amount":6500,"date":"2026-11-02T03:00:00.000Z","type":"CREDIT",
                               "status":"POSTED","currencyCode":"BRL"}],
                             "next":"?accountId=a1&after=cur%3D2"}""");
                }
            }
            case "/investments" -> {
                if (query.contains("page=2")) {
                    enviar(ex, 200, """
                            {"total":2,"totalPages":2,"page":2,"results":[
                              {"id":"i2","name":"Previdência VGBL","type":"SECURITY","subtype":"RETIREMENT","balance":800,
                               "currencyCode":"BRL","status":"ACTIVE"}]}""");
                } else {
                    enviar(ex, 200, """
                            {"total":2,"totalPages":2,"page":1,"results":[
                              {"id":"i1","name":"CDB Banco X","type":"FIXED_INCOME","subtype":"CDB","balance":10500.5,
                               "amount":10500.5,"amountOriginal":10000,"currencyCode":"BRL","purchaseDate":"2025-12-18T00:00:00.000Z",
                               "dueDate":"2027-12-18T00:00:00.000Z","rate":110,"rateType":"CDI","fixedAnnualRate":null,
                               "status":"ACTIVE"}]}""");
                }
            }
            default -> enviar(ex, 500, "{}");
        }
    }

    private static void enviar(HttpExchange ex, int status, String body) throws IOException {
        byte[] b = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().add("Content-Type", "application/json");
        ex.sendResponseHeaders(status, b.length);
        ex.getResponseBody().write(b);
        ex.close();
    }

    @Test
    void autenticaUmaVezEReusaAChave() {
        assertThat(client.connectToken(null)).isEqualTo("tok-123");
        assertThat(client.item("item-1")).isEqualTo(new PluggyApi.Item("item-1", "Pluggy Bank", "UPDATED", "SUCCESS", null));
        assertThat(auths.get()).isEqualTo(1);
    }

    @Test
    void contas() {
        List<PluggyApi.Account> contas = client.accounts("item-1");
        assertThat(contas).hasSize(2);
        assertThat(contas.get(0).nome()).isEqualTo("Conta Corrente");
        assertThat(contas.get(1).nome()).isEqualTo("Black");
        assertThat(contas.get(1).tipo()).isEqualTo("CREDIT");
        assertThat(contas.get(1).saldo()).isEqualByComparingTo("-503.1");
        assertThat(chamadas).contains("GET /accounts?itemId=item-1");
    }

    @Test
    void investimentosDeTodasAsPaginas() {
        List<PluggyApi.Investment> inv = client.investments("item-1");
        assertThat(inv).extracting(PluggyApi.Investment::id).containsExactly("i1", "i2");
        PluggyApi.Investment cdb = inv.get(0);
        assertThat(cdb.saldo()).isEqualByComparingTo("10500.5");
        assertThat(cdb.aplicado()).isEqualByComparingTo("10000");
        assertThat(cdb.dataAplicacao()).isEqualTo(LocalDate.of(2025, 12, 18));
        assertThat(cdb.vencimento()).isEqualTo(LocalDate.of(2027, 12, 18));
        assertThat(cdb.taxa()).isEqualTo("110% do CDI");
        assertThat(inv.get(1).aplicado()).isNull();
        assertThat(chamadas).contains("GET /investments?itemId=item-1&page=1&pageSize=500",
                "GET /investments?itemId=item-1&page=2&pageSize=500");
    }

    @Test
    void taxaComoOBancoMostra() {
        assertThat(PluggyHttpClient.taxa(new java.math.BigDecimal("100"), "CDI", null)).isEqualTo("100% do CDI");
        assertThat(PluggyHttpClient.taxa(null, "IPCA", new java.math.BigDecimal("6.5"))).isEqualTo("IPCA + 6,5%");
        assertThat(PluggyHttpClient.taxa(null, "PRE_FIXADO", new java.math.BigDecimal("12.5"))).isEqualTo("12,5% ao ano");
        assertThat(PluggyHttpClient.taxa(null, null, null)).isNull();
    }

    @Test
    void transacoesSeguemOCursorSemRecodificar() {
        List<PluggyApi.Transaction> t = client.transactions("a1", LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30));
        assertThat(t).extracting(PluggyApi.Transaction::id).containsExactly("t1", "t2", "t3");
        assertThat(t.get(0).data()).isEqualTo(LocalDate.of(2026, 11, 1));
        assertThat(t.get(0).tipo()).isEqualTo("DEBIT");
        // sem description, usa descriptionRaw
        assertThat(t.get(2).descricao()).isEqualTo("PIX RECEBIDO");
        assertThat(chamadas).contains("GET /v2/transactions?accountId=a1&dateFrom=2026-11-01&dateTo=2026-11-30",
                "GET /v2/transactions?accountId=a1&after=cur%3D2");
    }

    @Test
    void chaveExpiradaRenovaUmaVez() {
        client.connectToken(null);
        expirarChave = true;
        assertThat(client.connectToken(null)).isEqualTo("tok-123");
        assertThat(auths.get()).isEqualTo(2);
    }

    @Test
    void errosViramMensagensSemVazarCredenciais() {
        assertThatThrownBy(() -> client.item("sumiu")).isInstanceOf(NotFoundException.class);
        AppProperties errado = new AppProperties(ZoneId.of("UTC"), null, null, null, null,
                new AppProperties.Pluggy("client-id", "senha-errada", "http://127.0.0.1:" + server.getAddress().getPort(), true), null, null, null, null, null);
        assertThatThrownBy(() -> new PluggyHttpClient(errado).connectToken(null))
                .isInstanceOf(BusinessException.class)
                .hasMessage(PluggyHttpClient.INDISPONIVEL)
                .hasMessageNotContaining("senha-errada")
                .hasMessageNotContaining("PLUGGY_");
        AppProperties semConfig = new AppProperties(ZoneId.of("UTC"), null, null, null, null,
                new AppProperties.Pluggy(null, null, "http://127.0.0.1:1", true), null, null, null, null, null);
        assertThatThrownBy(() -> new PluggyHttpClient(semConfig).connectToken(null))
                .isInstanceOf(BusinessException.class).hasMessage(PluggyHttpClient.INDISPONIVEL);
    }

    @Test
    void foraDoAr() {
        AppProperties fora = new AppProperties(ZoneId.of("UTC"), null, null, null, null,
                new AppProperties.Pluggy("a", "b", "http://127.0.0.1:1", true), null, null, null, null, null);
        assertThatThrownBy(() -> new PluggyHttpClient(fora).connectToken(null))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Não consegui falar com a Pluggy");
    }
}
