package com.cofrinhofinance.card;

import java.time.LocalDate;
import java.time.YearMonth;

/**
 * Ciclo de uma fatura de cartão, identificada pelo mês do vencimento.
 *
 * Compras de {@code inicio} até {@code fim} (inclusive) entram nesta fatura;
 * {@code fim} é a véspera do fechamento, porque compras no dia do fechamento já
 * caem na fatura seguinte (o "melhor dia de compra"). Dias que não existem no mês
 * (ex.: fechamento dia 31 em fevereiro) viram o último dia do mês.
 *
 * Se o vencimento é num dia depois do fechamento (fecha 20, vence 28), os dois
 * ficam no mesmo mês; senão (fecha 28, vence 5) o fechamento é no mês anterior.
 */
public record CicloFatura(YearMonth mes, LocalDate inicio, LocalDate fim, LocalDate fechamento,
                          LocalDate vencimento) {

    public enum Status {
        /** Ainda recebendo compras. */
        ABERTA,
        /** Fechou e ainda não venceu. */
        FECHADA,
        /** Já venceu. */
        PASSADA
    }

    /** A fatura que vence em {@code mesVencimento}. */
    public static CicloFatura doMes(YearMonth mesVencimento, int diaFechamento, int diaVencimento) {
        YearMonth mesFechamento = diaVencimento > diaFechamento ? mesVencimento : mesVencimento.minusMonths(1);
        LocalDate fechamento = dia(mesFechamento, diaFechamento);
        LocalDate fechamentoAnterior = dia(mesFechamento.minusMonths(1), diaFechamento);
        return new CicloFatura(mesVencimento, fechamentoAnterior, fechamento.minusDays(1), fechamento,
                dia(mesVencimento, diaVencimento));
    }

    /** A fatura em que cai uma compra feita em {@code data}. */
    public static CicloFatura daCompra(LocalDate data, int diaFechamento, int diaVencimento) {
        YearMonth m = YearMonth.from(data);
        YearMonth mesFechamento = data.isBefore(dia(m, diaFechamento)) ? m : m.plusMonths(1);
        YearMonth mesVencimento = diaVencimento > diaFechamento ? mesFechamento : mesFechamento.plusMonths(1);
        return doMes(mesVencimento, diaFechamento, diaVencimento);
    }

    public Status status(LocalDate hoje) {
        if (hoje.isBefore(fechamento)) {
            return Status.ABERTA;
        }
        return hoje.isAfter(vencimento) ? Status.PASSADA : Status.FECHADA;
    }

    public boolean contem(LocalDate data) {
        return !data.isBefore(inicio) && !data.isAfter(fim);
    }

    private static LocalDate dia(YearMonth m, int dia) {
        return m.atDay(Math.min(dia, m.lengthOfMonth()));
    }
}
