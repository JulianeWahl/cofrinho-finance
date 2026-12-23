package com.cofrinhofinance.patrimonio;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.cambio.Cambio;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public final class PatrimonioDtos {

    private PatrimonioDtos() {
    }

    /**
     * Tudo o que é seu: contas (sem cartões, que são dívida) e investimentos.
     *
     * @param totalBrl    tudo em reais pela cotação do app (moeda sem cotação fica de fora da soma)
     * @param porMoeda    cada moeda separada, sem conversão (só as moedas que você tem)
     * @param cotacoes    a cotação usada (a mesma de todas as telas)
     * @param variacaoMes quanto o total em reais mudou desde o fim do mês passado (null sem histórico)
     */
    public record Resumo(BigDecimal totalBrl, List<PorMoeda> porMoeda, Cambio.Cotacoes cotacoes,
            BigDecimal variacaoMes, List<ContaResumo> contas, List<PorTipo> porTipo, Reserva reserva,
            List<Vencimento> vencimentos) {
    }

    /**
     * @param emBrl       o total desta moeda em reais (null sem cotação)
     * @param variacaoMes quanto esta moeda mudou no mês, na própria moeda (null sem histórico)
     */
    public record PorMoeda(Moeda moeda, BigDecimal contas, BigDecimal investido, BigDecimal total,
            BigDecimal emBrl, BigDecimal variacaoMes) {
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
     * Um ponto da evolução (fim do mês; o mês atual é hoje), com cada moeda separada.
     *
     * @param investido null nos meses antes de o cofrinho acompanhar os investimentos
     * @param cotacoes  reais por unidade de cada moeda naquele mês (PTAX)
     */
    public record PontoEvolucao(YearMonth mes, Map<Moeda, BigDecimal> contas, Map<Moeda, BigDecimal> investido,
            Map<Moeda, BigDecimal> cotacoes, BigDecimal contasEmBrl, BigDecimal investidoEmBrl, BigDecimal totalBrl) {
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
     * @param emOutraMoeda investimentos em outra moeda (ficam de fora: CDI e IPCA são do real)
     * @param indices     CDI e IPCA acumulados nos últimos 12 meses, mês a mês
     */
    public record Rendimento(BigDecimal aplicado, BigDecimal valor, Double carteira, Double cdi, Double ipca,
            BigDecimal seFosseCdi, YearMonth ipcaAte, List<ItemRendimento> itens, int semDados, int emOutraMoeda,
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
