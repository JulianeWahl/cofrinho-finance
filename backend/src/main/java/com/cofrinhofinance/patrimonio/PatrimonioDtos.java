package com.cofrinhofinance.patrimonio;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Set;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.patrimonio.Indices.Cotacao;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public final class PatrimonioDtos {

    private PatrimonioDtos() {
    }

    /**
     * Tudo o que é seu: contas (sem cartões, que são dívida) e investimentos.
     *
     * @param totalBrl    tudo em reais, com o euro pela cotação (sem cotação: só a parte em reais)
     * @param eurEmBrl    a parte em euro convertida (null sem cotação)
     * @param variacaoMes quanto o total mudou desde o fim do mês passado (null sem histórico)
     */
    public record Resumo(BigDecimal totalBrl, BigDecimal brl, BigDecimal eur, BigDecimal eurEmBrl, Cotacao cotacao,
            BigDecimal contasBrl, BigDecimal contasEur, BigDecimal investidoBrl, BigDecimal investidoEur,
            BigDecimal variacaoMes, List<ContaResumo> contas, List<PorTipo> porTipo, Reserva reserva,
            List<Vencimento> vencimentos) {
    }

    public record ContaResumo(Long id, String nome, Moeda moeda, BigDecimal saldo, boolean reserva) {
    }

    /** Investimentos somados por tipo e moeda, do maior para o menor (em reais). */
    public record PorTipo(TipoInvestimento tipo, String rotulo, Moeda moeda, BigDecimal valor, BigDecimal emBrl,
            int quantidade) {
    }

    /**
     * @param valorBrl     o que está marcado como reserva, em reais
     * @param gastoMensal  média de gastos por mês nos meses completos usados (em reais); null sem gastos
     * @param mesesDeGasto quantos meses completos entraram na média (até 6)
     * @param meses        quantos meses de gastos a reserva cobre; null sem gastos para comparar
     * @param itens        quantas contas e investimentos estão marcados
     */
    public record Reserva(BigDecimal valorBrl, BigDecimal gastoMensal, int mesesDeGasto, Double meses, int metaMeses,
            int itens) {
    }

    public record Vencimento(Long id, String nome, LocalDate data, long dias, Moeda moeda, BigDecimal valor) {
    }

    /**
     * Um ponto da evolução (fim do mês; o mês atual é hoje).
     *
     * @param investidoBrl null nos meses antes de o cofrinho acompanhar os investimentos
     * @param cotacao      reais por euro usados naquele mês
     */
    public record PontoEvolucao(YearMonth mes, BigDecimal contasBrl, BigDecimal contasEur, BigDecimal investidoBrl,
            BigDecimal investidoEur, BigDecimal cotacao, BigDecimal contasEmBrl, BigDecimal investidoEmBrl,
            BigDecimal totalBrl) {
    }

    public record Evolucao(List<PontoEvolucao> meses, YearMonth investimentosDesde) {
    }

    /**
     * Rendimento dos investimentos em reais que têm valor aplicado e data, comparado com o
     * que o CDI e o IPCA fizeram no mesmo período de cada um. Percentuais como 12.34 (%).
     *
     * @param seFosseCdi  quanto o total aplicado valeria hoje rendendo 100% do CDI
     * @param ipcaAte     último mês do IPCA já publicado
     * @param semDados    investimentos em reais sem valor aplicado ou data (ficam de fora)
     * @param emEuro      investimentos em euro (ficam de fora: CDI e IPCA são do real)
     * @param indices     CDI e IPCA acumulados nos últimos 12 meses, mês a mês
     */
    public record Rendimento(BigDecimal aplicado, BigDecimal valor, Double carteira, Double cdi, Double ipca,
            BigDecimal seFosseCdi, YearMonth ipcaAte, List<ItemRendimento> itens, int semDados, int emEuro,
            List<PontoIndice> indices) {
    }

    public record ItemRendimento(Long id, String nome, String tipoRotulo, LocalDate desde, BigDecimal aplicado,
            BigDecimal valor, double rendeu, double cdi, double ipca) {
    }

    /** Acumulado do começo da janela até o fim de cada mês (o atual, até hoje); IPCA null se ainda não saiu. */
    public record PontoIndice(YearMonth mes, double cdi, Double ipca) {
    }

    /** O que entra na reserva: troca a lista inteira. */
    public record ReservaRequest(@NotNull @Min(1) @Max(36) Integer metaMeses, @NotNull Set<Long> contaIds,
            @NotNull Set<Long> investimentoIds) {
    }
}
