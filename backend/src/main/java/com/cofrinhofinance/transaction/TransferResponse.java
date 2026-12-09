package com.cofrinhofinance.transaction;

import java.util.UUID;

/** As duas pernas: {@code saida} (DESPESA na origem) e {@code entrada} (RECEITA no destino). */
public record TransferResponse(UUID id, TransactionResponse saida, TransactionResponse entrada) {
}
