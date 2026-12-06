package com.cofrinhofinance.account;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.ConflictException;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;
import com.cofrinhofinance.transaction.TransactionRepository;

@Service
public class AccountService {

    private final AccountRepository accounts;
    private final OwnerRepository owners;
    private final TransactionRepository transactions;

    public AccountService(AccountRepository accounts, OwnerRepository owners, TransactionRepository transactions) {
        this.accounts = accounts;
        this.owners = owners;
        this.transactions = transactions;
    }

    /** Contas do owner com o saldo atual (uma única query agregada, sem N+1). */
    @Transactional(readOnly = true)
    public List<AccountResponse> list(Long ownerId) {
        Map<Long, BigDecimal> movement = transactions.netMovementByAccount(ownerId);
        return accounts.findByOwnerIdOrderByIdAsc(ownerId).stream()
                .map(a -> AccountResponse.of(a, a.getSaldoInicial().add(movement.getOrDefault(a.getId(), BigDecimal.ZERO))))
                .toList();
    }

    @Transactional(readOnly = true)
    public AccountResponse get(Long ownerId, Long accountId) {
        Account a = require(ownerId, accountId);
        return AccountResponse.of(a, currentBalance(a));
    }

    @Transactional
    public AccountResponse create(Long ownerId, AccountRequest req) {
        String nome = req.nome().trim();
        if (accounts.existsByOwnerIdAndNomeIgnoreCase(ownerId, nome)) {
            throw new ConflictException("Já existe uma conta chamada \"" + nome + "\".");
        }
        BigDecimal saldoInicial = req.saldoInicial() == null ? BigDecimal.ZERO : req.saldoInicial();
        TipoConta tipo = req.tipo() == null ? TipoConta.CORRENTE : req.tipo();
        String instituicao = StringUtils.hasText(req.instituicao()) ? req.instituicao().trim() : null;
        Owner owner = owners.getReferenceById(ownerId);
        boolean temDadosDeCartao = req.limite() != null || req.diaFechamento() != null || req.diaVencimento() != null;

        Account a;
        if (tipo == TipoConta.CARTAO) {
            if (req.limite() == null || req.diaFechamento() == null || req.diaVencimento() == null) {
                throw new BusinessException("Cartão precisa de limite, diaFechamento e diaVencimento.");
            }
            a = Account.cartao(owner, nome, req.moeda(), saldoInicial, instituicao,
                    req.limite(), req.diaFechamento(), req.diaVencimento());
        } else {
            if (temDadosDeCartao) {
                throw new BusinessException("limite, diaFechamento e diaVencimento só valem para contas do tipo CARTAO.");
            }
            a = new Account(owner, nome, req.moeda(), saldoInicial, tipo, instituicao);
        }
        return AccountResponse.of(accounts.save(a), saldoInicial);
    }

    /** Busca uma conta garantindo que pertence ao owner (senão, 404). */
    @Transactional(readOnly = true)
    public Account require(Long ownerId, Long accountId) {
        return accounts.findByIdAndOwnerId(accountId, ownerId)
                .orElseThrow(() -> new NotFoundException("Conta " + accountId + " não encontrada."));
    }

    @Transactional(readOnly = true)
    public BigDecimal currentBalance(Account a) {
        return a.getSaldoInicial().add(transactions.netMovement(a.getId()));
    }
}
