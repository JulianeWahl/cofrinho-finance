package com.cofrinhofinance.transaction;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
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
        @NotNull @DecimalMin(value = "0.01", message = "deve ser maior que zero")
        @Digits(integer = 13, fraction = 2, message = "deve ter no máximo 2 casas decimais") BigDecimal valor,
        @DecimalMin(value = "0.01", message = "deve ser maior que zero")
        @Digits(integer = 13, fraction = 2, message = "deve ter no máximo 2 casas decimais") BigDecimal valorDestino,
        @Size(max = 255) String descricao,
        Long categoryId,
        LocalDate data) {
}
