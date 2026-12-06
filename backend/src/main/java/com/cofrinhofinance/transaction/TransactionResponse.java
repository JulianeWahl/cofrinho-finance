package com.cofrinhofinance.transaction;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import com.cofrinhofinance.category.Category;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.installment.InstallmentPlan;

/**
 * Transação. categoryId/categoryNome/categoryIcone são null em transferências
 * sem categoria; installmentPlanId/parcelaNumero/totalParcelas só em parcelas.
 */
public record TransactionResponse(
        Long id,
        Long accountId,
        String accountNome,
        Moeda moeda,
        Long categoryId,
        String categoryNome,
        String categoryIcone,
        Tipo tipo,
        BigDecimal valor,
        String descricao,
        LocalDate data,
        Instant criadoEm,
        boolean oculta,
        UUID transferId,
        Long installmentPlanId,
        Short parcelaNumero,
        Short totalParcelas,
        Origem origem) {

    public static TransactionResponse of(Transaction t) {
        Category c = t.getCategory();
        InstallmentPlan p = t.getInstallmentPlan();
        return new TransactionResponse(
                t.getId(),
                t.getAccount().getId(),
                t.getAccount().getNome(),
                t.getAccount().getMoeda(),
                c == null ? null : c.getId(),
                c == null ? null : c.getNome(),
                c == null ? null : c.getIcone(),
                t.getTipo(),
                t.getValor(),
                t.getDescricao(),
                t.getData(),
                t.getCriadoEm(),
                t.isOculta(),
                t.getTransferId(),
                p == null ? null : p.getId(),
                t.getParcelaNumero(),
                p == null ? null : p.getTotalParcelas(),
                t.getOrigem());
    }
}
