package com.cofrinhofinance.recurring;

import com.cofrinhofinance.common.validacao.Limites;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountService;
import com.cofrinhofinance.category.Category;
import com.cofrinhofinance.category.CategoryService;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.recurring.SubscriptionDetector.Candidate;
import com.cofrinhofinance.recurring.SubscriptionDetector.Found;
import com.cofrinhofinance.recurring.SubscriptionDtos.DetectResponse;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionListResponse;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionRequest;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionResponse;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionSummary;
import com.cofrinhofinance.transaction.Transaction;
import com.cofrinhofinance.transaction.TransactionRepository;

@Service
public class SubscriptionService {

    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);
    /** Quanto histórico a detecção olha. */
    private static final int DIAS_DE_HISTORICO = 400;

    private final RecurringPaymentRepository subscriptions;
    private final TransactionRepository transactions;
    private final AccountService accounts;
    private final CategoryService categories;
    private final Clock clock;

    public SubscriptionService(RecurringPaymentRepository subscriptions, TransactionRepository transactions,
                               AccountService accounts, CategoryService categories, Clock clock) {
        this.subscriptions = subscriptions;
        this.transactions = transactions;
        this.accounts = accounts;
        this.categories = categories;
        this.clock = clock;
    }

    /**
     * Assinaturas do owner (próxima cobrança primeiro). Ativas com a próxima
     * cobrança no passado são avançadas para hoje ou depois.
     */
    @Transactional
    public SubscriptionListResponse list(Long ownerId) {
        LocalDate hoje = LocalDate.now(clock);
        List<RecurringPayment> all = subscriptions.findByAccountOwnerIdOrderByProximaCobrancaAscIdAsc(ownerId);
        all.stream().filter(RecurringPayment::isAtivo).forEach(r -> r.avancarAte(hoje.minusDays(1)));
        Map<Long, List<Transaction>> pagamentos = pagamentos(all);
        List<SubscriptionResponse> itens = all.stream()
                .sorted(Comparator.comparing(RecurringPayment::isAtivo).reversed()
                        .thenComparing(RecurringPayment::isIgnorada)
                        .thenComparing(RecurringPayment::getProximaCobranca))
                .map(r -> toResponse(r, pagamentos.getOrDefault(r.getId(), List.of()), hoje))
                .toList();
        return new SubscriptionListResponse(summaries(itens), itens);
    }

    @Transactional
    public SubscriptionResponse create(Long ownerId, SubscriptionRequest req) {
        Resolved r = resolve(ownerId, req);
        RecurringPayment s = new RecurringPayment(r.account(), r.category(), req.descricao().trim(), req.valor(),
                periodicidade(req), req.proximaCobranca(), false);
        if (req.ativo() != null) {
            s.setAtivo(req.ativo());
        }
        return toResponse(subscriptions.save(s), List.of(), LocalDate.now(clock));
    }

    @Transactional
    public SubscriptionResponse update(Long ownerId, Long id, SubscriptionRequest req) {
        RecurringPayment s = require(ownerId, id);
        Resolved r = resolve(ownerId, req);
        s.atualizar(r.account(), r.category(), req.descricao().trim(), req.valor(), periodicidade(req),
                req.proximaCobranca(), req.ativo() == null || req.ativo());
        return toResponse(s, pagamentos(List.of(s)).getOrDefault(s.getId(), List.of()), LocalDate.now(clock));
    }

    /** Exclui a assinatura; as cobranças continuam, só perdem o vínculo. */
    @Transactional
    public void delete(Long ownerId, Long id) {
        RecurringPayment s = require(ownerId, id);
        transactions.findByRecurringPaymentIdIn(List.of(id)).forEach(t -> t.vincularAssinatura(null));
        subscriptions.delete(s);
    }

    /** "Não é assinatura" (ou desfaz): a detecção deixa de recriá-la e ela sai dos totais. */
    @Transactional
    public SubscriptionResponse ignorar(Long ownerId, Long id, boolean ignorar) {
        RecurringPayment s = require(ownerId, id);
        s.ignorar(ignorar);
        LocalDate hoje = LocalDate.now(clock);
        if (!ignorar) {
            s.avancarAte(hoje.minusDays(1));
        }
        return toResponse(s, pagamentos(List.of(s)).getOrDefault(s.getId(), List.of()), hoje);
    }

    /**
     * Procura cobranças mensais repetidas ainda sem assinatura. Se já existe uma
     * assinatura com a mesma descrição na conta, só liga as cobranças a ela;
     * senão cria uma assinatura nova marcada como "detectada".
     * Também tira da lista o que a busca criou antes de saber que conta fixa não é
     * assinatura (ex.: "Aluguel"): vai para "Não são assinaturas". As criadas à mão ficam.
     */
    @Transactional
    public DetectResponse detect(Long ownerId) {
        LocalDate hoje = LocalDate.now(clock);
        List<Transaction> candidatas = transactions.candidatasAAssinatura(ownerId, hoje.minusDays(DIAS_DE_HISTORICO));
        Map<Long, Transaction> porId = candidatas.stream().collect(Collectors.toMap(Transaction::getId, t -> t));
        List<Found> found = SubscriptionDetector.detect(candidatas.stream()
                .map(t -> new Candidate(t.getId(), t.getAccount().getId(), t.getCategory().getId(),
                        t.getDescricao(), t.getValor(), t.getData()))
                .toList(), hoje);

        List<RecurringPayment> existentes = subscriptions.findByAccountOwnerIdOrderByProximaCobrancaAscIdAsc(ownerId);
        List<String> retiradas = new ArrayList<>();
        for (RecurringPayment s : existentes) {
            if (s.isDetectada() && !s.isIgnorada() && SubscriptionDetector.contaFixa(s.getDescricao())) {
                s.ignorar(true);
                retiradas.add(s.getDescricao());
            }
        }
        List<RecurringPayment> criadas = new ArrayList<>();
        int vinculadas = 0;
        for (Found f : found) {
            Optional<RecurringPayment> existente = existentes.stream()
                    .filter(s -> s.getAccount().getId().equals(f.accountId())
                            && SubscriptionDetector.mesmaDescricao(s.getDescricao(), f.descricao()))
                    .findFirst();
            if (existente.isPresent() && existente.get().isIgnorada()) {
                continue;   // o usuário disse que isso não é assinatura
            }
            RecurringPayment alvo = existente.orElseGet(() -> {
                Transaction ultima = porId.get(f.cobrancas().getLast().transactionId());
                RecurringPayment nova = new RecurringPayment(ultima.getAccount(), ultima.getCategory(),
                        truncate(f.descricao()), f.valor(), Periodicidade.MENSAL, f.ultimaCobranca(), true);
                nova.avancarAte(hoje.minusDays(1));
                criadas.add(subscriptions.save(nova));
                return nova;
            });
            for (Candidate c : f.cobrancas()) {
                porId.get(c.transactionId()).vincularAssinatura(alvo);
                vinculadas++;
            }
        }
        Map<Long, List<Transaction>> pagamentos = pagamentos(criadas);
        return new DetectResponse(criadas.stream()
                .map(s -> toResponse(s, pagamentos.getOrDefault(s.getId(), List.of()), hoje)).toList(), vinculadas,
                retiradas);
    }

    /**
     * Liga um lançamento novo à assinatura ativa correspondente (mesma conta,
     * descrição e valor parecidos) e avança a próxima cobrança.
     */
    @Transactional
    public void vincularSeCorresponder(Transaction t) {
        if (t.getTipo() != Tipo.DESPESA || t.isTransferencia() || t.getInstallmentPlan() != null
                || t.getRecurringPayment() != null || t.getDescricao() == null || t.getAccount().getId() == null) {
            return;
        }
        subscriptions.findByAccountIdAndAtivoTrue(t.getAccount().getId()).stream()
                .filter(s -> SubscriptionDetector.mesmaDescricao(s.getDescricao(), t.getDescricao())
                        && SubscriptionDetector.valorCompativel(s.getValor(), t.getValor()))
                .findFirst()
                .ifPresent(s -> {
                    t.vincularAssinatura(s);
                    s.avancarAte(t.getData());
                });
    }

    // ------------------------------------------------------------------ apoio

    private RecurringPayment require(Long ownerId, Long id) {
        return subscriptions.findByIdAndAccountOwnerId(id, ownerId)
                .orElseThrow(() -> new NotFoundException("Assinatura " + id + " não encontrada."));
    }

    private Resolved resolve(Long ownerId, SubscriptionRequest req) {
        Account account = accounts.require(ownerId, req.accountId());
        Category category = categories.require(ownerId, req.categoryId());
        if (category.getTipo() != Tipo.DESPESA) {
            throw new BusinessException("Assinatura é uma despesa: escolha uma categoria de DESPESA.");
        }
        return new Resolved(account, category);
    }

    private static Periodicidade periodicidade(SubscriptionRequest req) {
        return req.periodicidade() == null ? Periodicidade.MENSAL : req.periodicidade();
    }

    private Map<Long, List<Transaction>> pagamentos(List<RecurringPayment> subs) {
        if (subs.isEmpty()) {
            return Map.of();
        }
        return transactions.findByRecurringPaymentIdIn(subs.stream().map(RecurringPayment::getId).toList()).stream()
                .collect(Collectors.groupingBy(t -> t.getRecurringPayment().getId()));
    }

    static SubscriptionResponse toResponse(RecurringPayment s, List<Transaction> pagamentos, LocalDate hoje) {
        Account a = s.getAccount();
        Category c = s.getCategory();
        return new SubscriptionResponse(s.getId(), s.getDescricao(), s.getValor(), s.valorMensal(), a.getMoeda(),
                a.getId(), a.getNome(), c.getId(), c.getNome(), c.getIcone(), s.getPeriodicidade(),
                s.getProximaCobranca(), ChronoUnit.DAYS.between(hoje, s.getProximaCobranca()), pagamentos.size(),
                pagamentos.stream().map(Transaction::getData).max(Comparator.naturalOrder()).orElse(null),
                pagamentos.stream().map(Transaction::getValor).reduce(ZERO, BigDecimal::add),
                s.isDetectada(), s.isAtivo(), s.isIgnorada());
    }

    static List<SubscriptionSummary> summaries(List<SubscriptionResponse> itens) {
        Map<Moeda, List<SubscriptionResponse>> porMoeda = itens.stream().filter(SubscriptionResponse::ativo)
                .collect(Collectors.groupingBy(SubscriptionResponse::moeda, TreeMap::new, Collectors.toList()));
        return porMoeda.entrySet().stream().map(e -> {
            BigDecimal mensal = e.getValue().stream().map(SubscriptionResponse::valorMensal)
                    .reduce(ZERO, BigDecimal::add);
            int n = e.getValue().size();
            return new SubscriptionSummary(e.getKey(), n, mensal, mensal.multiply(BigDecimal.valueOf(12)),
                    mensal.divide(BigDecimal.valueOf(n), 2, RoundingMode.HALF_UP));
        }).toList();
    }

    private static String truncate(String s) {
        return Limites.cortarDescricao(s);
    }

    private record Resolved(Account account, Category category) {
    }
}
