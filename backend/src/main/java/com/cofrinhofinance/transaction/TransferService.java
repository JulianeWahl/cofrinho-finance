package com.cofrinhofinance.transaction;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountService;
import com.cofrinhofinance.category.Category;
import com.cofrinhofinance.category.CategoryService;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.common.Tipo;

/**
 * Transferências: duas transações com o mesmo transferId, DESPESA na origem e
 * RECEITA no destino. Contam no saldo das duas contas e ficam fora dos relatórios.
 */
@Service
public class TransferService {

    private final TransactionRepository transactions;
    private final AccountService accounts;
    private final CategoryService categories;
    private final Clock clock;

    public TransferService(TransactionRepository transactions, AccountService accounts,
                           CategoryService categories, Clock clock) {
        this.transactions = transactions;
        this.accounts = accounts;
        this.categories = categories;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public TransferResponse get(Long ownerId, UUID id) {
        return response(id, legs(ownerId, id));
    }

    @Transactional
    public TransferResponse create(Long ownerId, TransferRequest req) {
        Resolved r = resolve(ownerId, req);
        UUID id = UUID.randomUUID();
        Transaction saida = Transaction.transferencia(id, r.de(), Tipo.DESPESA, req.valor(), r.descricao(),
                r.data(), r.category());
        Transaction entrada = Transaction.transferencia(id, r.para(), Tipo.RECEITA, r.valorDestino(),
                r.descricao(), r.data(), r.category());
        transactions.save(saida);
        transactions.save(entrada);
        return new TransferResponse(id, TransactionResponse.of(saida), TransactionResponse.of(entrada));
    }

    @Transactional
    public TransferResponse update(Long ownerId, UUID id, TransferRequest req) {
        Legs legs = legs(ownerId, id);
        Resolved r = resolve(ownerId, req);
        legs.saida().atualizarPerna(r.de(), req.valor(), r.descricao(), r.data(), r.category());
        legs.entrada().atualizarPerna(r.para(), r.valorDestino(), r.descricao(), r.data(), r.category());
        return response(id, legs);
    }

    @Transactional
    public void delete(Long ownerId, UUID id) {
        Legs legs = legs(ownerId, id);
        transactions.delete(legs.saida());
        transactions.delete(legs.entrada());
    }

    // ------------------------------------------------------------------ apoio

    private Resolved resolve(Long ownerId, TransferRequest req) {
        if (req.deAccountId().equals(req.paraAccountId())) {
            throw new BusinessException("Escolha contas diferentes para a origem e o destino.");
        }
        Account de = accounts.require(ownerId, req.deAccountId());
        Account para = accounts.require(ownerId, req.paraAccountId());
        BigDecimal valorDestino;
        if (de.getMoeda() == para.getMoeda()) {
            if (req.valorDestino() != null && req.valorDestino().compareTo(req.valor()) != 0) {
                throw new BusinessException("As duas contas estão em " + de.getMoeda()
                        + ": valorDestino deve ser omitido.");
            }
            valorDestino = req.valor();
        } else {
            if (req.valorDestino() == null) {
                throw new BusinessException("Contas em moedas diferentes (" + de.getMoeda() + " → "
                        + para.getMoeda() + "): informe valorDestino, o quanto chegou no destino.");
            }
            valorDestino = req.valorDestino();
        }
        Category category = req.categoryId() == null ? null : categories.require(ownerId, req.categoryId());
        LocalDate data = req.data() == null ? LocalDate.now(clock) : req.data();
        String descricao = StringUtils.hasText(req.descricao()) ? req.descricao().trim()
                : "Transferência " + de.getNome() + " → " + para.getNome();
        return new Resolved(de, para, valorDestino, category, data, descricao);
    }

    private Legs legs(Long ownerId, UUID id) {
        List<Transaction> list = transactions.findByTransferIdAndAccountOwnerIdOrderByTipoAsc(id, ownerId);
        Transaction saida = list.stream().filter(t -> t.getTipo() == Tipo.DESPESA).findFirst().orElse(null);
        Transaction entrada = list.stream().filter(t -> t.getTipo() == Tipo.RECEITA).findFirst().orElse(null);
        if (saida == null || entrada == null) {
            throw new NotFoundException("Transferência " + id + " não encontrada.");
        }
        return new Legs(saida, entrada);
    }

    private static TransferResponse response(UUID id, Legs legs) {
        return new TransferResponse(id, TransactionResponse.of(legs.saida()), TransactionResponse.of(legs.entrada()));
    }

    private record Legs(Transaction saida, Transaction entrada) {
    }

    private record Resolved(Account de, Account para, BigDecimal valorDestino, Category category,
                            LocalDate data, String descricao) {
    }
}
