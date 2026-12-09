package com.cofrinhofinance.openfinance;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * O que o cofrinho usa da API da Pluggy (https://docs.pluggy.ai).
 * Interface para os testes poderem trocar por uma Pluggy de mentira.
 */
public interface PluggyApi {

    /** Token de 30 min para abrir o widget (com itemId: para reconectar um login existente). */
    String connectToken(String itemId);

    Item item(String itemId);

    List<Account> accounts(String itemId);

    /** Lançamentos de uma conta no período (todas as páginas). */
    List<Transaction> transactions(String accountId, LocalDate from, LocalDate to);

    /** Pede à Pluggy para buscar dados novos no banco (assíncrono do lado dela). */
    void refresh(String itemId);

    /** Desconecta: a Pluggy apaga as credenciais e os dados dela. */
    void delete(String itemId);

    /**
     * @param status UPDATED, UPDATING, LOGIN_ERROR, OUTDATED ou WAITING_USER_INPUT
     */
    record Item(String id, String banco, String status, String executionStatus, String erro) {
    }

    /**
     * @param tipo BANK (conta) ou CREDIT (cartão)
     */
    record Account(String id, String tipo, String subtipo, String nome, String numero, String moeda,
            BigDecimal saldo) {
    }

    /**
     * @param tipo   DEBIT (saiu) ou CREDIT (entrou)
     * @param status POSTED ou PENDING
     */
    record Transaction(String id, String descricao, BigDecimal valor, LocalDate data, String tipo, String status,
            String moeda) {
    }
}
