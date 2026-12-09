package com.cofrinhofinance.transaction;

/**
 * Gancho chamado depois que um lançamento é criado (pela API, pelo bot ou por
 * importação). Usado para ligar a cobrança a uma assinatura conhecida sem que
 * o pacote de transações dependa do de assinaturas.
 */
@FunctionalInterface
public interface TransactionListener {

    void created(Transaction transaction);
}
