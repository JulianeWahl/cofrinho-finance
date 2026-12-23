package com.cofrinhofinance.transaction;

import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.common.validacao.Valor;
import com.cofrinhofinance.common.validacao.DataDeLancamento;
import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Transferência entre duas contas do usuário (ex.: pagar a fatura do cartão,
 * guardar na poupança, mandar reais para a conta em euro).
 *
 * @param valor        quanto sai da conta de origem
 * @param valorDestino quanto chega no destino; obrigatório só se as moedas forem
 *                     diferentes (câmbio), e proibido se forem iguais
 * @param categoryId   opcional (ex.: uma categoria "Pagamento de fatura")
 * @param data         opcional; padrão = hoje
 */
public record TransferRequest(
        @NotNull Long deAccountId,
        @NotNull Long paraAccountId,
        @NotNull @Valor BigDecimal valor,
        @Valor BigDecimal valorDestino,
        @Size(max = Limites.DESCRICAO, message = Limites.MSG_DESCRICAO) String descricao,
        Long categoryId,
        @DataDeLancamento LocalDate data) {
}
