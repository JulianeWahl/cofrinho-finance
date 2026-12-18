package com.cofrinhofinance.openfinance;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.config.AppProperties;

/**
 * Cliente HTTP da Pluggy. A chave de API (POST /auth) vale 2 h; guardamos por
 * 1h50 e renovamos uma vez se a Pluggy responder 401/403.
 * As credenciais nunca saem do servidor nem aparecem em mensagens de erro.
 */
@Component
class PluggyHttpClient implements PluggyApi {

    private static final Logger log = LoggerFactory.getLogger(PluggyHttpClient.class);
    /** O que quem usa vê quando a conexão com bancos não está disponível (sem detalhe de configuração). */
    static final String INDISPONIVEL = "Conexão com banco indisponível no momento.";
    private static final Duration VALIDADE_CHAVE = Duration.ofMinutes(110);
    /** Proteção contra paginação sem fim. */
    private static final int MAX_PAGINAS = 100;

    private final AppProperties.Pluggy config;
    private final RestClient http;
    private String apiKey;
    private Instant apiKeyExpira = Instant.EPOCH;

    PluggyHttpClient(AppProperties props) {
        this.config = props.pluggy();
        this.http = RestClient.builder().baseUrl(config.baseUrl()).build();
    }

    // --------------------------------------------------------- respostas cruas

    record AuthResponse(String apiKey) {
    }

    record ConnectTokenResponse(String accessToken) {
    }

    record Connector(String name) {
    }

    record ItemError(String code, String message) {
    }

    record ItemResponse(String id, Connector connector, String status, String executionStatus, ItemError error) {
    }

    record AccountResponse(String id, String type, String subtype, String name, String marketingName, String number,
            String currencyCode, BigDecimal balance) {
    }

    record Page<T>(List<T> results, String next, Integer totalPages) {
    }

    record TransactionResponse(String id, String description, String descriptionRaw, BigDecimal amount, String date,
            String type, String status, String currencyCode) {
    }

    record InvestmentResponse(String id, String name, String type, String subtype, String currencyCode,
            BigDecimal balance, BigDecimal amount, BigDecimal amountOriginal, String purchaseDate, String issueDate,
            String date, String dueDate, BigDecimal rate, String rateType, BigDecimal fixedAnnualRate, String status) {
    }

    // -------------------------------------------------------------- operações

    @Override
    public String connectToken(String itemId) {
        Map<String, Object> body = new HashMap<>();
        if (itemId != null) {
            body.put("itemId", itemId);
        }
        return autenticado(() -> http.post().uri("/connect_token").header("X-API-KEY", chave())
                .contentType(MediaType.APPLICATION_JSON).body(body)
                .retrieve().body(ConnectTokenResponse.class)).accessToken();
    }

    @Override
    public Item item(String itemId) {
        ItemResponse r = autenticado(() -> http.get().uri("/items/{id}", itemId).header("X-API-KEY", chave())
                .retrieve().body(ItemResponse.class));
        return new Item(r.id(), r.connector() == null ? "Banco" : r.connector().name(), r.status(), r.executionStatus(),
                r.error() == null ? null : r.error().message());
    }

    @Override
    public List<Account> accounts(String itemId) {
        Page<AccountResponse> p = autenticado(() -> http.get().uri("/accounts?itemId={id}", itemId)
                .header("X-API-KEY", chave()).retrieve()
                .body(new org.springframework.core.ParameterizedTypeReference<Page<AccountResponse>>() {
                }));
        return p.results().stream().map(a -> new Account(a.id(), a.type(), a.subtype(),
                a.marketingName() != null && !a.marketingName().isBlank() ? a.marketingName() : a.name(),
                a.number(), a.currencyCode(), a.balance())).toList();
    }

    /** GET /v2/transactions com paginação por cursor ({@code next} é a query string da próxima página). */
    @Override
    public List<Transaction> transactions(String accountId, LocalDate from, LocalDate to) {
        List<Transaction> todas = new ArrayList<>();
        String query = "accountId=" + accountId + "&dateFrom=" + from + "&dateTo=" + to;
        for (int pagina = 0; query != null && pagina < MAX_PAGINAS; pagina++) {
            String q = query.startsWith("?") ? query.substring(1) : query;
            Page<TransactionResponse> p = autenticado(() -> http.get().uri(java.net.URI.create(config.baseUrl() + "/v2/transactions?" + q))
                    .header("X-API-KEY", chave()).retrieve()
                    .body(new org.springframework.core.ParameterizedTypeReference<Page<TransactionResponse>>() {
                    }));
            for (TransactionResponse t : p.results()) {
                todas.add(new Transaction(t.id(),
                        t.description() != null && !t.description().isBlank() ? t.description() : t.descriptionRaw(),
                        t.amount(), t.date() == null ? null : LocalDate.parse(t.date().substring(0, 10)), t.type(),
                        t.status(), t.currencyCode()));
            }
            query = p.next() == null || p.next().isBlank() ? null : p.next();
        }
        return todas;
    }

    /** GET /investments com paginação por número de página. */
    @Override
    public List<Investment> investments(String itemId) {
        List<Investment> todos = new ArrayList<>();
        for (int pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
            int n = pagina;
            Page<InvestmentResponse> p = autenticado(() -> http.get()
                    .uri("/investments?itemId={id}&page={p}&pageSize=500", itemId, n)
                    .header("X-API-KEY", chave()).retrieve()
                    .body(new org.springframework.core.ParameterizedTypeReference<Page<InvestmentResponse>>() {
                    }));
            if (p == null || p.results() == null) {
                break;
            }
            for (InvestmentResponse i : p.results()) {
                todos.add(investimento(i));
            }
            if (p.totalPages() == null || pagina >= p.totalPages()) {
                break;
            }
        }
        return todos;
    }

    static Investment investimento(InvestmentResponse i) {
        LocalDate aplicacao = data(i.purchaseDate()) != null ? data(i.purchaseDate()) : data(i.issueDate());
        BigDecimal saldo = i.balance() != null ? i.balance() : i.amount();
        return new Investment(i.id(), i.name(), i.type(), i.subtype(), i.currencyCode(), saldo, i.amountOriginal(),
                aplicacao, data(i.dueDate()), taxa(i.rate(), i.rateType(), i.fixedAnnualRate()), i.status());
    }

    /** "110% do CDI", "IPCA + 6%", "12,5% ao ano" ou null. */
    static String taxa(BigDecimal rate, String rateType, BigDecimal fixa) {
        java.text.DecimalFormat f = new java.text.DecimalFormat("0.##",
                java.text.DecimalFormatSymbols.getInstance(java.util.Locale.of("pt", "BR")));
        String tipo = rateType == null ? null : rateType.strip().toUpperCase(java.util.Locale.ROOT);
        boolean temIndice = tipo != null && !tipo.isEmpty() && !"PRE_FIXADO".equals(tipo) && !"PREFIXADO".equals(tipo);
        if (temIndice && rate != null && rate.signum() > 0 && (fixa == null || fixa.signum() == 0)) {
            return f.format(rate) + "% do " + tipo;
        }
        if (temIndice && fixa != null && fixa.signum() > 0) {
            return tipo + " + " + f.format(fixa) + "%";
        }
        if (fixa != null && fixa.signum() > 0) {
            return f.format(fixa) + "% ao ano";
        }
        return null;
    }

    private static LocalDate data(String iso) {
        return iso == null || iso.length() < 10 ? null : LocalDate.parse(iso.substring(0, 10));
    }

    @Override
    public void refresh(String itemId) {
        autenticado(() -> http.patch().uri("/items/{id}", itemId).header("X-API-KEY", chave())
                .contentType(MediaType.APPLICATION_JSON).body(Map.of()).retrieve().toBodilessEntity());
    }

    @Override
    public void delete(String itemId) {
        try {
            autenticado(() -> http.delete().uri("/items/{id}", itemId).header("X-API-KEY", chave())
                    .retrieve().toBodilessEntity());
        } catch (NotFoundException e) {
            // já não existe do lado da Pluggy: tudo bem
        }
    }

    // ------------------------------------------------------------ autenticação

    private synchronized String chave() {
        if (!config.configurado()) {
            // o detalhe técnico fica no log; quem usa o app só precisa saber que não dá agora
            log.warn("Conexão com bancos desligada: faltam PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET no ambiente.");
            throw new BusinessException(INDISPONIVEL);
        }
        if (apiKey == null || Instant.now().isAfter(apiKeyExpira)) {
            AuthResponse r = http.post().uri("/auth").contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("clientId", config.clientId(), "clientSecret", config.clientSecret()))
                    .retrieve().body(AuthResponse.class);
            apiKey = r.apiKey();
            apiKeyExpira = Instant.now().plus(VALIDADE_CHAVE);
        }
        return apiKey;
    }

    private synchronized void esquecerChave() {
        apiKey = null;
    }

    /** Executa; se a chave expirou do lado da Pluggy, renova e tenta de novo uma vez. Traduz erros. */
    private <T> T autenticado(Supplier<T> chamada) {
        try {
            try {
                return chamada.get();
            } catch (RestClientResponseException e) {
                if (e.getStatusCode().value() == 401 || e.getStatusCode().value() == 403) {
                    esquecerChave();
                    return chamada.get();
                }
                throw e;
            }
        } catch (RestClientResponseException e) {
            if (e.getStatusCode().isSameCodeAs(HttpStatus.NOT_FOUND)) {
                throw new NotFoundException("A Pluggy não encontrou este recurso.");
            }
            boolean credenciais = e.getStatusCode().value() == 401 || e.getStatusCode().value() == 403;
            if (credenciais) {
                log.warn("A Pluggy recusou as credenciais: confira PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET.");
                throw new BusinessException(INDISPONIVEL);
            }
            log.warn("Pluggy respondeu {}", e.getStatusCode().value());
            throw new BusinessException("A Pluggy respondeu com erro " + e.getStatusCode().value() + ". Tente de novo em instantes.");
        } catch (RestClientException e) {
            log.warn("Pluggy indisponível: {}", e.getClass().getSimpleName());
            throw new BusinessException("Não consegui falar com a Pluggy agora. Tente de novo em instantes.");
        }
    }
}
