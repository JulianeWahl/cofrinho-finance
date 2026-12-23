package com.cofrinhofinance.card;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountRepository;
import com.cofrinhofinance.account.AccountService;
import com.cofrinhofinance.card.CardDtos.CardResponse;
import com.cofrinhofinance.card.CardDtos.InvoiceDetail;
import com.cofrinhofinance.card.CardDtos.InvoiceSummary;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.transaction.Transaction;
import com.cofrinhofinance.transaction.TransactionRepository;
import com.cofrinhofinance.transaction.TransactionResponse;

/** Cartões de crédito: limite, fatura atual e histórico de faturas. */
@Service
@Transactional(readOnly = true)
public class CardService {

    static final int MAX_MESES = 24;
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);
    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private final AccountRepository accounts;
    private final AccountService accountService;
    private final TransactionRepository transactions;
    private final Clock clock;

    public CardService(AccountRepository accounts, AccountService accountService,
                       TransactionRepository transactions, Clock clock) {
        this.accounts = accounts;
        this.accountService = accountService;
        this.transactions = transactions;
        this.clock = clock;
    }

    public List<CardResponse> list(Long ownerId) {
        return accounts.findByOwnerIdOrderByIdAsc(ownerId).stream()
                .filter(Account::isCartao)
                .map(this::toResponse)
                .toList();
    }

    public CardResponse get(Long ownerId, Long id) {
        return toResponse(requireCard(ownerId, id));
    }

    /** Fatura que vence em {@code mes} (padrão: a fatura aberta), com as transações. */
    public InvoiceDetail invoice(Long ownerId, Long id, YearMonth mes) {
        Account card = requireCard(ownerId, id);
        LocalDate hoje = LocalDate.now(clock);
        CicloFatura ciclo = mes != null ? ciclo(card, mes) : atual(card, hoje);
        List<Transaction> doCiclo = doCiclo(card, ciclo);
        return new InvoiceDetail(card.getId(), card.getNome(), card.getMoeda(), summary(ciclo, doCiclo, hoje),
                doCiclo.stream().map(TransactionResponse::of).toList());
    }

    /**
     * As últimas {@code meses} faturas, da mais antiga até a aberta, mais
     * {@code futuras} faturas seguintes (com as parcelas já programadas).
     */
    public List<InvoiceSummary> history(Long ownerId, Long id, Integer meses, Integer futuras) {
        int n = meses == null ? 12 : meses;
        int f = futuras == null ? 0 : futuras;
        if (n < 1 || n > MAX_MESES) {
            throw new BusinessException("meses deve estar entre 1 e " + MAX_MESES + ".");
        }
        if (f < 0 || f > 12) {
            throw new BusinessException("futuras deve estar entre 0 e 12.");
        }
        Account card = requireCard(ownerId, id);
        LocalDate hoje = LocalDate.now(clock);
        YearMonth aberta = atual(card, hoje).mes();
        YearMonth ultima = aberta.plusMonths(f);
        CicloFatura primeira = ciclo(card, aberta.minusMonths(n - 1));
        List<Transaction> todas = transactions.findByAccountIdAndDataBetweenOrderByDataDescIdDesc(card.getId(),
                primeira.inicio(), ciclo(card, ultima).fim());
        List<InvoiceSummary> out = new ArrayList<>();
        for (YearMonth m = aberta.minusMonths(n - 1); !m.isAfter(ultima); m = m.plusMonths(1)) {
            CicloFatura c = ciclo(card, m);
            out.add(summary(c, todas.stream().filter(t -> c.contem(t.getData())).toList(), hoje));
        }
        return out;
    }

    // ------------------------------------------------------------------ apoio

    private CardResponse toResponse(Account card) {
        LocalDate hoje = LocalDate.now(clock);
        BigDecimal saldo = accountService.currentBalance(card);
        // limite: parcelas futuras já ocupam, como no banco
        BigDecimal comprometido = accountService.committedBalance(card);
        BigDecimal usado = comprometido.signum() < 0 ? comprometido.negate() : ZERO;
        BigDecimal limite = card.getLimite();
        CicloFatura atual = atual(card, hoje);
        CicloFatura anterior = ciclo(card, atual.mes().minusMonths(1));
        InvoiceSummary fechada = anterior.status(hoje) == CicloFatura.Status.FECHADA
                ? summary(anterior, doCiclo(card, anterior), hoje) : null;
        return new CardResponse(card.getId(), card.getNome(), card.getInstituicao(), card.getMoeda(), limite,
                usado.setScale(2), limite.subtract(usado),
                limite.signum() == 0 ? ZERO : usado.multiply(HUNDRED).divide(limite, 2, RoundingMode.HALF_UP),
                card.getDiaFechamento(), card.getDiaVencimento(), saldo,
                summary(atual, doCiclo(card, atual), hoje), fechada);
    }

    private List<Transaction> doCiclo(Account card, CicloFatura c) {
        return transactions.findByAccountIdAndDataBetweenOrderByDataDescIdDesc(card.getId(), c.inicio(), c.fim());
    }

    /**
     * Total = compras − estornos do ciclo; transferências (pagamentos da fatura) ficam de fora, e
     * também um pagamento importado que ainda espera o outro lado (entrada oculta).
     */
    static InvoiceSummary summary(CicloFatura c, List<Transaction> doCiclo, LocalDate hoje) {
        List<Transaction> compras = doCiclo.stream()
                .filter(t -> !t.isTransferencia() && !(t.isOculta() && t.getTipo() == Tipo.RECEITA)).toList();
        BigDecimal total = compras.stream()
                .map(t -> t.getTipo() == Tipo.DESPESA ? t.getValor() : t.getValor().negate())
                .reduce(ZERO, BigDecimal::add);
        return new InvoiceSummary(c.mes(), c.inicio(), c.fim(), c.fechamento(), c.vencimento(), total,
                compras.size(), c.status(hoje), ChronoUnit.DAYS.between(hoje, c.vencimento()));
    }

    private static CicloFatura ciclo(Account card, YearMonth mes) {
        return CicloFatura.doMes(mes, card.getDiaFechamento(), card.getDiaVencimento());
    }

    private static CicloFatura atual(Account card, LocalDate hoje) {
        return CicloFatura.daCompra(hoje, card.getDiaFechamento(), card.getDiaVencimento());
    }

    private Account requireCard(Long ownerId, Long id) {
        Account a = accountService.require(ownerId, id);
        if (!a.isCartao()) {
            throw new BusinessException("A conta \"" + a.getNome() + "\" não é um cartão de crédito.");
        }
        return a;
    }
}
