package com.cofrinhofinance;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import com.cofrinhofinance.patrimonio.BcbApi;

/**
 * Banco Central dos testes (nenhum teste depende da internet): CDI de 1% em todo mês,
 * IPCA de 0,4% até o mês passado (o do mês ainda não saiu), euro a R$ 6,00 e dólar a R$ 5,00.
 */
public class BcbDeMentira implements BcbApi {

    public static final BigDecimal CDI = new BigDecimal("1.00");
    public static final BigDecimal IPCA = new BigDecimal("0.40");
    public static final BigDecimal EURO = new BigDecimal("6.0000");
    public static final BigDecimal DOLAR = new BigDecimal("5.0000");

    public final AtomicInteger chamadas = new AtomicInteger();
    public volatile boolean foraDoAr;

    @Override
    public List<Ponto> serie(Serie serie, LocalDate de, LocalDate ate) {
        chamadas.incrementAndGet();
        if (foraDoAr) {
            throw new IllegalStateException("Banco Central fora do ar");
        }
        List<Ponto> pontos = new ArrayList<>();
        if (serie.mensal()) {
            YearMonth fim = serie == Serie.IPCA ? YearMonth.from(ate).minusMonths(1) : YearMonth.from(ate);
            for (YearMonth m = YearMonth.from(de); !m.isAfter(fim); m = m.plusMonths(1)) {
                pontos.add(new Ponto(m.atDay(1), serie == Serie.CDI ? CDI : IPCA));
            }
        } else {
            for (LocalDate d = de; !d.isAfter(ate); d = d.plusDays(1)) {
                pontos.add(new Ponto(d, serie == Serie.USD ? DOLAR : EURO));
            }
        }
        return pontos;
    }
}
