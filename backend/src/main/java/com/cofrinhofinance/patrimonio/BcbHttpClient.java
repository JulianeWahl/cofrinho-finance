package com.cofrinhofinance.patrimonio;

import java.math.BigDecimal;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Objects;

import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/** Cliente HTTP do SGS: https://api.bcb.gov.br/dados/serie/bcdata.sgs.{codigo}/dados. */
@Component
class BcbHttpClient implements BcbApi {

    private static final DateTimeFormatter BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final RestClient http;

    BcbHttpClient() {
        HttpClient jdk = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NORMAL).build();
        JdkClientHttpRequestFactory fabrica = new JdkClientHttpRequestFactory(jdk);
        fabrica.setReadTimeout(Duration.ofSeconds(15));
        this.http = RestClient.builder().baseUrl("https://api.bcb.gov.br").requestFactory(fabrica).build();
    }

    record Linha(String data, String valor) {
    }

    @Override
    public List<Ponto> serie(Serie serie, LocalDate de, LocalDate ate) {
        Linha[] linhas = http.get()
                .uri("/dados/serie/bcdata.sgs.{c}/dados?formato=json&dataInicial={de}&dataFinal={ate}",
                        serie.codigo(), de.format(BR), ate.format(BR))
                .retrieve().body(Linha[].class);
        if (linhas == null) {
            return List.of();
        }
        return java.util.Arrays.stream(linhas).filter(Objects::nonNull)
                .filter(l -> l.data() != null && l.valor() != null && !l.valor().isBlank())
                .map(l -> new Ponto(LocalDate.parse(l.data(), BR), new BigDecimal(l.valor().strip())))
                .toList();
    }
}
