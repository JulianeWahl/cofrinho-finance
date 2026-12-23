package com.cofrinhofinance.installment;

import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.common.validacao.Valor;
import com.cofrinhofinance.common.validacao.DataDeLancamento;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import com.cofrinhofinance.common.Moeda;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class InstallmentDtos {

    private InstallmentDtos() {
    }

    public enum Status {
        ATIVO,
        FINALIZADO
    }

    /**
     * Compra parcelada: gera uma despesa por parcela, uma por mês a partir de
     * {@code dataCompra} (padrão: hoje). Centavos que sobram da divisão vão para a última.
     */
    public record InstallmentRequest(
            @NotNull Long accountId,
            @NotNull Long categoryId,
            @NotBlank(message = Limites.MSG_OBRIGATORIO) @Size(max = Limites.DESCRICAO, message = Limites.MSG_DESCRICAO) String descricao,
            @NotNull @Valor
            @DecimalMin(value = "0.02", message = "O total precisa dar pelo menos 0,01 por parcela.") BigDecimal valorTotal,
            @NotNull @Min(value = Limites.PARCELAS_MINIMAS, message = Limites.MSG_PARCELAS)
            @Max(value = Limites.PARCELAS_MAXIMAS, message = Limites.MSG_PARCELAS) Integer parcelas,
            @DataDeLancamento LocalDate dataCompra) {
    }

    /**
     * @param parcelasPagas  parcelas cuja data já chegou
     * @param proximaParcela data da próxima parcela; null se não há mais
     * @param ultimaParcela  data da última parcela (estimada se nem todas foram lançadas)
     */
    public record InstallmentResponse(
            Long id,
            String descricao,
            Long accountId,
            String accountNome,
            String instituicao,
            Moeda moeda,
            Long categoryId,
            String categoryNome,
            String categoryIcone,
            LocalDate dataCompra,
            BigDecimal valorTotal,
            int totalParcelas,
            BigDecimal valorParcela,
            int parcelasPagas,
            BigDecimal valorPago,
            BigDecimal valorRestante,
            LocalDate proximaParcela,
            LocalDate ultimaParcela,
            Status status) {
    }

    /** Resumo dos parcelamentos em andamento numa moeda. */
    public record InstallmentSummary(Moeda moeda, int emAndamento, BigDecimal valorTotal, BigDecimal valorPago,
                                     BigDecimal valorRestante, BigDecimal percentualPago, YearMonth ultimaParcela,
                                     BigDecimal parcelasDoMes) {
    }

    public record InstallmentListResponse(List<InstallmentSummary> resumos, List<InstallmentResponse> itens) {
    }
}
