package com.cofrinhofinance.pote;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;

import com.cofrinhofinance.pote.PoteDtos.Situacao;

/** Quanto falta e quanto guardar por mês. Sem Spring, fácil de testar. */
final class Planos {

    private Planos() {
    }

    record Plano(Double percentual, BigDecimal falta, Integer meses, BigDecimal porMes, Situacao situacao) {
    }

    /**
     * Meses até o prazo contam a partir do mês atual: prazo no mês que vem = 1 mês para
     * guardar; prazo neste mês = guardar tudo agora (1 mês).
     */
    static Plano calcular(BigDecimal meta, BigDecimal guardado, YearMonth prazo, YearMonth atual) {
        if (meta == null || meta.signum() <= 0) {
            return new Plano(null, null, meses(prazo, atual), null, Situacao.SEM_META);
        }
        double percentual = Math.round(guardado.doubleValue() / meta.doubleValue() * 1000) / 10.0;
        BigDecimal falta = meta.subtract(guardado).max(BigDecimal.ZERO);
        Integer meses = meses(prazo, atual);
        if (falta.signum() == 0) {
            return new Plano(percentual, falta, meses, null, Situacao.COMPLETO);
        }
        if (prazo == null) {
            return new Plano(percentual, falta, null, null, Situacao.SEM_PRAZO);
        }
        if (prazo.isBefore(atual)) {
            return new Plano(percentual, falta, meses, null, Situacao.ATRASADO);
        }
        int divisor = Math.max(1, meses);
        BigDecimal porMes = falta.divide(BigDecimal.valueOf(divisor), 2, RoundingMode.CEILING);
        return new Plano(percentual, falta, meses, porMes, Situacao.GUARDAR);
    }

    private static Integer meses(YearMonth prazo, YearMonth atual) {
        return prazo == null ? null : (int) ChronoUnit.MONTHS.between(atual, prazo);
    }
}
