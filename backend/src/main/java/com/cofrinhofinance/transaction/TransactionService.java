package com.cofrinhofinance.transaction;

import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.common.validacao.TextoLimpo;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountService;
import com.cofrinhofinance.category.Category;
import com.cofrinhofinance.category.CategoryService;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.common.PageResponse;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;

@Service
public class TransactionService {

    private final TransactionRepository transactions;
    private final AccountService accounts;
    private final CategoryService categories;
    private final TransactionListener listener;
    private final Clock clock;

    public TransactionService(TransactionRepository transactions, AccountService accounts,
                              CategoryService categories, TransactionListener listener, Clock clock) {
        this.transactions = transactions;
        this.accounts = accounts;
        this.categories = categories;
        this.listener = listener;
        this.clock = clock;
    }

    /**
     * Monta o filtro da listagem: valida o período e, se a categoria pedida for
     * um grupo, inclui as subcategorias dele.
     */
    @Transactional(readOnly = true)
    public TransactionFilter filter(Long ownerId, Long accountId, Moeda moeda, Long categoryId, Tipo tipo, LocalDate from, LocalDate to,
                                    String q, boolean incluirOcultas) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new BusinessException("Período inválido: 'from' é posterior a 'to'.");
        }
        List<Long> categoryIds = categoryId == null ? List.of() : categories.idsComSubcategorias(ownerId, categoryId);
        return new TransactionFilter(accountId, moeda, categoryIds, tipo, from, to, q, incluirOcultas);
    }

    @Transactional(readOnly = true)
    public PageResponse<TransactionResponse> list(Long ownerId, TransactionFilter filter, Pageable pageable) {
        return PageResponse.of(transactions.findAll(filter.toSpecification(ownerId), pageable), TransactionResponse::of);
    }

    @Transactional(readOnly = true)
    public TransactionTotals totals(Long ownerId, TransactionFilter filter) {
        return transactions.totals(filter.toSpecification(ownerId));
    }

    @Transactional(readOnly = true)
    public TransactionResponse get(Long ownerId, Long id) {
        return TransactionResponse.of(require(ownerId, id));
    }

    @Transactional
    public TransactionResponse create(Long ownerId, TransactionRequest req) {
        return create(ownerId, req, Origem.MANUAL);
    }

    @Transactional
    public TransactionResponse create(Long ownerId, TransactionRequest req, Origem origem) {
        Resolved r = resolve(ownerId, req);
        Transaction t = new Transaction(r.account(), r.category(), r.tipo(), req.valor(), clean(req.descricao()), r.data());
        t.origem(origem, null);
        transactions.save(t);
        listener.created(t);
        return TransactionResponse.of(t);
    }

    /**
     * Lançamento vindo de importação (OFX, Open Finance): já validado pelo importador.
     * Retorna null se esse {@code idExterno} já existe na conta (importação repetida).
     */
    @Transactional
    public Transaction importar(Account account, Category category, Tipo tipo, java.math.BigDecimal valor,
            String descricao, String descricaoOriginal, LocalDate data, Origem origem, String idExterno, boolean oculta) {
        if (category.getTipo() != tipo) {
            throw new BusinessException("A categoria \"" + category.getNome() + "\" é de " + category.getTipo()
                    + ", mas o lançamento \"" + descricao + "\" é " + tipo + ".");
        }
        if (!transactions.idsExternosExistentes(account.getId(), List.of(idExterno)).isEmpty()) {
            return null;
        }
        // exibida: até 140 com "…"; o texto inteiro do banco (até 500) fica guardado à parte
        String limpa = clean(descricao);
        String original = descricaoOriginal != null ? descricaoOriginal
                : limpa != null && limpa.length() > Limites.DESCRICAO ? limpa : null;
        Transaction t = new Transaction(account, category, tipo, valor, Limites.cortarDescricao(limpa), data);
        t.setDescricaoOriginal(Limites.limitar(TextoLimpo.limpar(original), Limites.DESCRICAO_ORIGINAL));
        t.origem(origem, idExterno);
        t.setOculta(oculta);
        transactions.save(t);
        listener.created(t);
        return t;
    }

    @Transactional
    public TransactionResponse update(Long ownerId, Long id, TransactionRequest req) {
        Transaction t = require(ownerId, id);
        if (t.isTransferencia()) {
            throw new BusinessException("Esta transação é parte de uma transferência. Edite a transferência.");
        }
        Resolved r = resolve(ownerId, req);
        t.update(r.account(), r.category(), r.tipo(), req.valor(), clean(req.descricao()), r.data());
        return TransactionResponse.of(t);
    }

    /** Outros lançamentos com a mesma descrição (sem o prefixo do banco) e outra categoria. */
    public record MesmaDescricao(int quantidade, String categoria) {
    }

    @Transactional(readOnly = true)
    public MesmaDescricao mesmaDescricao(Long ownerId, Long id) {
        Transaction t = require(ownerId, id);
        return new MesmaDescricao(outrosComAMesmaDescricao(ownerId, t).size(),
                t.getCategory() == null ? null : t.getCategory().getNome());
    }

    /**
     * Aplica a categoria deste lançamento aos outros com a mesma descrição (mesmo tipo, fora de
     * transferências). As próximas importações já aprendem sozinhas; isto corrige os antigos.
     */
    @Transactional
    public int aplicarCategoriaAosParecidos(Long ownerId, Long id) {
        Transaction t = require(ownerId, id);
        List<Transaction> outros = outrosComAMesmaDescricao(ownerId, t);
        outros.forEach(o -> o.update(o.getAccount(), t.getCategory(), o.getTipo(), o.getValor(), o.getDescricao(),
                o.getData()));
        return outros.size();
    }

    private List<Transaction> outrosComAMesmaDescricao(Long ownerId, Transaction t) {
        String chave = com.cofrinhofinance.importacao.CategorySuggester.chave(t.getDescricao());
        if (t.getCategory() == null || t.isTransferencia() || chave.isEmpty()) {
            return List.of();
        }
        return transactions.comDescricao(ownerId, t.getTipo()).stream()
                .filter(o -> !o.getId().equals(t.getId()) && o.getCategory() != null
                        && !o.getCategory().getId().equals(t.getCategory().getId())
                        && chave.equals(com.cofrinhofinance.importacao.CategorySuggester.chave(o.getDescricao())))
                .toList();
    }

    /** Esconde (ou mostra de novo) a transação nos relatórios; o saldo não muda. */
    @Transactional
    public TransactionResponse setOculta(Long ownerId, Long id, boolean oculta) {
        Transaction t = require(ownerId, id);
        t.setOculta(oculta);
        return TransactionResponse.of(t);
    }

    /** Excluir uma perna de transferência exclui as duas (senão o dinheiro "some"). */
    @Transactional
    public void delete(Long ownerId, Long id) {
        Transaction t = require(ownerId, id);
        if (t.isTransferencia()) {
            transactions.deleteAll(transactions.findByTransferId(t.getTransferId()));
        } else {
            transactions.delete(t);
        }
    }

    private Transaction require(Long ownerId, Long id) {
        return transactions.findByIdAndAccountOwnerId(id, ownerId)
                .orElseThrow(() -> new NotFoundException("Transação " + id + " não encontrada."));
    }

    /** Valida conta (do owner), categoria e coerência do tipo; aplica padrões. */
    private Resolved resolve(Long ownerId, TransactionRequest req) {
        Account account = accounts.require(ownerId, req.accountId());
        Category category = categories.require(ownerId, req.categoryId());
        Tipo tipo = req.tipo() == null ? category.getTipo() : req.tipo();
        if (tipo != category.getTipo()) {
            throw new BusinessException("A categoria \"" + category.getNome() + "\" é de "
                    + category.getTipo() + ", mas a transação é " + tipo + ".");
        }
        LocalDate data = req.data() == null ? LocalDate.now(clock) : req.data();
        return new Resolved(account, category, tipo, data);
    }

    private static String clean(String descricao) {
        return StringUtils.hasText(descricao) ? descricao.trim() : null;
    }

    private record Resolved(Account account, Category category, Tipo tipo, LocalDate data) {
    }
}
