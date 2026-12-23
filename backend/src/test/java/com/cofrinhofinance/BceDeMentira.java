package com.cofrinhofinance;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import com.cofrinhofinance.cambio.BceApi;
import com.cofrinhofinance.common.Moeda;

/** BCE dos testes: euro a R$ 6,10 e dólar a R$ 5,10 (diferente da PTAX, para dar para ver qual valeu). */
public class BceDeMentira implements BceApi {

    public final AtomicInteger chamadas = new AtomicInteger();
    public volatile boolean foraDoAr;

    @Override
    public Taxas atuais() {
        chamadas.incrementAndGet();
        if (foraDoAr) {
            throw new IllegalStateException("BCE fora do ar");
        }
        return new Taxas(LocalDate.now().minusDays(1),
                Map.of(Moeda.EUR, new BigDecimal("6.10"), Moeda.USD, new BigDecimal("5.10")));
    }
}
