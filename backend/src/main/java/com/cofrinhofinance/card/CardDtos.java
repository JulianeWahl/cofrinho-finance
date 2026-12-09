package com.cofrinhofinance.card;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.transaction.TransactionResponse;

public final class CardDtos {

    private CardDtos() {
    }

    /**
     * @param total          compras − estornos do ciclo (pagamentos de fatura, que são
     *                       transferências, não entram)
     * @param diasAteVencer  negativo = já venceu
     */
    public record InvoiceSummary(YearMonth mes, LocalDate inicio, LocalDate fim, LocalDate fechamento,
                                 LocalDate vencimento, BigDecimal total, int quantidade,
                                 CicloFatura.Status status, long diasAteVencer) {
    }

    public record InvoiceDetail(Long accountId, String nome, Moeda moeda, InvoiceSummary fatura,
                                List<TransactionResponse> transacoes) {
    }

    /**
     * @param usado          limite comprometido: dívida + parcelas futuras já lançadas (nunca negativo)
     * @param saldoAtual     saldo de hoje (sem as parcelas futuras)
     * @param disponivel     limite − usado (pode ficar negativo se passou do limite)
     * @param faturaAtual    a fatura aberta, recebendo compras
     * @param faturaFechada  a última fatura fechada que ainda não venceu (null se não há)
     */
    public record CardResponse(Long id, String nome, String instituicao, Moeda moeda, BigDecimal limite,
                               BigDecimal usado, BigDecimal disponivel, BigDecimal percentualUsado,
                               int diaFechamento, int diaVencimento, BigDecimal saldoAtual,
                               InvoiceSummary faturaAtual, InvoiceSummary faturaFechada) {
    }
}
