package com.cofrinhofinance.cambio;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.LocalDate;
import java.util.EnumMap;
import java.util.Map;

import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import com.cofrinhofinance.common.Moeda;

/** Cliente do Frankfurter: https://api.frankfurter.dev/v1/latest?base=EUR&symbols=BRL,USD. */
@Component
class BceHttpClient implements BceApi {

    private final RestClient http;

    BceHttpClient() {
        HttpClient jdk = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NORMAL).build();
        JdkClientHttpRequestFactory fabrica = new JdkClientHttpRequestFactory(jdk);
        fabrica.setReadTimeout(Duration.ofSeconds(10));
        this.http = RestClient.builder().baseUrl("https://api.frankfurter.dev").requestFactory(fabrica).build();
    }

    record Resposta(String date, Map<String, BigDecimal> rates) {
    }

    @Override
    public Taxas atuais() {
        Resposta r = http.get().uri("/v1/latest?base=EUR&symbols=BRL,USD").retrieve().body(Resposta.class);
        if (r == null || r.rates() == null || r.rates().get("BRL") == null || r.rates().get("USD") == null) {
            throw new IllegalStateException("Resposta do Frankfurter sem BRL ou USD");
        }
        BigDecimal brlPorEuro = r.rates().get("BRL");
        Map<Moeda, BigDecimal> m = new EnumMap<>(Moeda.class);
        m.put(Moeda.EUR, brlPorEuro);
        m.put(Moeda.USD, brlPorEuro.divide(r.rates().get("USD"), 8, RoundingMode.HALF_UP));
        return new Taxas(LocalDate.parse(r.date()), m);
    }
}
