package com.cofrinhofinance.patrimonio;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.NavigableMap;

/**
 * Contas de rendimento, sem Spring (fáceis de testar). Os índices do Banco Central são
 * mensais; num mês pela metade conta só a fração dos dias, com juros compostos.
 */
final class Rendimentos {

    private Rendimentos() {
    }

    /**
     * Quanto R$ 1 aplicado em {@code de} vira em {@code ate} rendendo o índice.
     *
     * @param mensal       % no mês, por mês
     * @param repetirUltimo para o CDI: mês ainda sem número usa o último publicado (é estável).
     *                      Para o IPCA, mês sem número fica de fora (ainda não saiu).
     */
    static double fator(LocalDate de, LocalDate ate, NavigableMap<YearMonth, BigDecimal> mensal, boolean repetirUltimo) {
        if (!ate.isAfter(de)) {
            return 1.0;
        }
        double fator = 1.0;
        YearMonth m = YearMonth.from(de);
        YearMonth fim = YearMonth.from(ate);
        while (!m.isAfter(fim)) {
            BigDecimal taxa = mensal.get(m);
            if (taxa == null && repetirUltimo) {
                Map.Entry<YearMonth, BigDecimal> antes = mensal.floorEntry(m);
                taxa = antes == null ? null : antes.getValue();
            }
            if (taxa != null) {
                LocalDate inicio = m.equals(YearMonth.from(de)) ? de : m.atDay(1);
                LocalDate termino = m.equals(fim) ? ate : m.plusMonths(1).atDay(1);
                double fracao = (double) ChronoUnit.DAYS.between(inicio, termino) / m.lengthOfMonth();
                fator *= Math.pow(1 + taxa.doubleValue() / 100, fracao);
            }
            m = m.plusMonths(1);
        }
        return fator;
    }

    /** Fator → percentual ("1.1234" → 12.34), arredondado em 2 casas. */
    static double percentual(double fator) {
        return Math.round((fator - 1) * 10_000) / 100.0;
    }
}
