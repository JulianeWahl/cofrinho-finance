package com.cofrinhofinance.recurring;

import org.springframework.stereotype.Component;

import com.cofrinhofinance.transaction.Transaction;
import com.cofrinhofinance.transaction.TransactionListener;

/** Liga cada despesa nova à assinatura correspondente, se houver. */
@Component
class SubscriptionLinker implements TransactionListener {

    private final SubscriptionService subscriptions;

    SubscriptionLinker(SubscriptionService subscriptions) {
        this.subscriptions = subscriptions;
    }

    @Override
    public void created(Transaction transaction) {
        subscriptions.vincularSeCorresponder(transaction);
    }
}
