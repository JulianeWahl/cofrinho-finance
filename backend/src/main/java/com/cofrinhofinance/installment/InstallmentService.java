package com.cofrinhofinance.installment;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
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
import com.cofrinhofinance.common.Texto;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentListResponse;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentRequest;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentResponse;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentSummary;
import com.cofrinhofinance.installment.InstallmentDtos.Status;
import com.cofrinhofinance.transaction.Origem;
import com.cofrinhofinance.transaction.Transaction;
import com.cofrinhofinance.transaction.TransactionRepository;

@Service
public class InstallmentService {

    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);
    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private final InstallmentPlanRepository plans;
    private final TransactionRepository transactions;
    private final AccountService accounts;
    private final CategoryService categories;
    private final Clock clock;

    public InstallmentService(InstallmentPlanRepository plans, TransactionRepository transactions,
                              AccountService accounts, CategoryService categories, Clock clock) {
        this.plans = plans;
        this.transactions = transactions;
        this.accounts = accounts;
        this.categories = categories;
        this.clock = clock;
    }

    @Transactional
    public InstallmentResponse create(Long ownerId, InstallmentRequest req) {
        return create(ownerId, req, Origem.MANUAL);
    }

    /** Cria o parcelamento marcando as parcelas com a origem dada (ex.: TELEGRAM, para o /desfazer). */
    @Transactional
    public InstallmentResponse create(Long ownerId, InstallmentRequest req, Origem origem) {
        Account account = accounts.require(ownerId, req.accountId());
        Category category = categories.require(ownerId, req.categoryId());
        if (category.getTipo() != Tipo.DESPESA) {
            throw new BusinessException("Parcelamento é uma despesa. Escolha uma categoria de despesa.");
        }
        int n = req.parcelas();
        LocalDate compra = req.dataCompra() == null ? LocalDate.now(clock) : req.dataCompra();
        String descricao = req.descricao().trim();
        InstallmentPlan plan = plans.save(new InstallmentPlan(account, descricao, req.valorTotal(), (short) n, compra));

        List<BigDecimal> valores = split(req.valorTotal(), n);
        List<Transaction> parcelas = new ArrayList<>();
        for (int i = 1; i <= n; i++) {
            Transaction t = new Transaction(account, category, Tipo.DESPESA, valores.get(i - 1), descricao,
                    compra.plusMonths(i - 1));
            t.vincularParcela(plan, (short) i);
            t.origem(origem, null);
            parcelas.add(t);
        }
        transactions.saveAll(parcelas);
        return toResponse(plan, parcelas, LocalDate.now(clock));
    }

    /**
     * Parcelamento que já existe para esta compra: mesma conta, total de parcelas, data da compra e
     * descrição (sem números e pontuação). As parcelas vêm por número.
     */
    @Transactional(readOnly = true)
    public Optional<Map<Integer, Transaction>> parcelasDaCompra(Long accountId, String base, int total,
            LocalDate dataCompra) {
        return planoDaCompra(accountId, base, total, dataCompra).map(p -> parcelasPorNumero(p.getId()));
    }

    /**
     * Uma parcela lida do extrato ("PARC 03/10"). Sem parcelamento para essa compra: cria o
     * parcelamento com esta parcela e as que faltam (as anteriores já passaram e não entram).
     * Com parcelamento: a parcela prevista recebe o lançamento do banco; já recebida, nada muda
     * (devolve null). A data é a da parcela no plano: compra + (n − 1) meses.
     */
    @Transactional
    public Transaction importarParcela(Account account, Category category, String base, int numero, int total,
            LocalDate dataCompra, BigDecimal valor, String idExterno, String descricaoOriginal, Origem origem) {
        if (category.getTipo() != Tipo.DESPESA) {
            throw new BusinessException("Parcela é uma despesa. Escolha uma categoria de despesa.");
        }
        if (numero < 1 || numero > total || total < 2) {
            throw new BusinessException("Parcela " + numero + " de " + total + " não existe.");
        }
        if (!transactions.idsExternosExistentes(account.getId(), List.of(idExterno)).isEmpty()) {
            return null;
        }
        String descricao = com.cofrinhofinance.common.validacao.Limites.cortarDescricao(base.strip());
        InstallmentPlan plan = planoDaCompra(account.getId(), base, total, dataCompra).orElse(null);
        if (plan == null) {
            plan = plans.save(new InstallmentPlan(account, descricao, valor.multiply(BigDecimal.valueOf(total)),
                    (short) total, dataCompra));
            List<Transaction> novas = new ArrayList<>();
            for (int i = numero; i <= total; i++) {
                Transaction t = new Transaction(account, category, Tipo.DESPESA, valor, descricao,
                        dataCompra.plusMonths(i - 1));
                t.vincularParcela(plan, (short) i);
                t.origem(origem, i == numero ? idExterno : null);
                if (i == numero) {
                    t.setDescricaoOriginal(descricaoOriginal);
                }
                novas.add(t);
            }
            transactions.saveAll(novas);
            return novas.getFirst();
        }
        Transaction prevista = parcelasPorNumero(plan.getId()).get(numero);
        if (prevista != null) {
            if (prevista.getIdExterno() != null) {
                return null;
            }
            prevista.receberDoExtrato(origem, idExterno, valor, descricaoOriginal);
            return prevista;
        }
        Transaction t = new Transaction(account, category, Tipo.DESPESA, valor, descricao,
                dataCompra.plusMonths(numero - 1));
        t.vincularParcela(plan, (short) numero);
        t.origem(origem, idExterno);
        t.setDescricaoOriginal(descricaoOriginal);
        return transactions.save(t);
    }

    private Optional<InstallmentPlan> planoDaCompra(Long accountId, String base, int total, LocalDate dataCompra) {
        String chave = Texto.chave(base);
        return plans.findByAccountIdAndTotalParcelasAndDataCompra(accountId, (short) total, dataCompra).stream()
                .filter(p -> Texto.chave(p.getDescricao()).equals(chave))
                .findFirst();
    }

    private Map<Integer, Transaction> parcelasPorNumero(Long planId) {
        Map<Integer, Transaction> out = new java.util.HashMap<>();
        transactions.findByInstallmentPlanIdInOrderByParcelaNumeroAsc(List.of(planId))
                .forEach(t -> out.putIfAbsent((int) t.getParcelaNumero(), t));
        return out;
    }

    /** Todos os parcelamentos (ou só os do status pedido), mais recentes primeiro. */
    @Transactional(readOnly = true)
    public InstallmentListResponse list(Long ownerId, Status status) {
        LocalDate hoje = LocalDate.now(clock);
        List<InstallmentPlan> all = plans.findByAccountOwnerIdOrderByDataCompraDescIdDesc(ownerId);
        Map<Long, List<Transaction>> parcelas = all.isEmpty() ? Map.of()
                : transactions.findByInstallmentPlanIdInOrderByParcelaNumeroAsc(
                        all.stream().map(InstallmentPlan::getId).toList()).stream()
                        .collect(Collectors.groupingBy(t -> t.getInstallmentPlan().getId()));
        List<InstallmentResponse> itens = all.stream()
                .map(p -> toResponse(p, parcelas.getOrDefault(p.getId(), List.of()), hoje))
                .toList();
        List<InstallmentResponse> filtrados = status == null ? itens
                : itens.stream().filter(i -> i.status() == status).toList();
        YearMonth mes = YearMonth.from(hoje);
        Map<Moeda, BigDecimal> doMes = parcelas.values().stream().flatMap(List::stream)
                .filter(t -> YearMonth.from(t.getData()).equals(mes))
                .collect(Collectors.groupingBy(t -> t.getAccount().getMoeda(),
                        Collectors.reducing(ZERO, Transaction::getValor, BigDecimal::add)));
        return new InstallmentListResponse(summaries(itens, doMes), filtrados);
    }

    /** Exclui o parcelamento e todas as parcelas. */
    @Transactional
    public void delete(Long ownerId, Long id) {
        InstallmentPlan plan = plans.findByIdAndAccountOwnerId(id, ownerId)
                .orElseThrow(() -> new NotFoundException("Parcelamento " + id + " não encontrado."));
        transactions.deleteAll(transactions.findByInstallmentPlanIdInOrderByParcelaNumeroAsc(List.of(id)));
        plans.delete(plan);
    }

    // ------------------------------------------------------------------ cálculo

    /** Divide em n parcelas iguais (arredondando para baixo); a diferença vai para a última. */
    static List<BigDecimal> split(BigDecimal total, int n) {
        BigDecimal parcela = total.divide(BigDecimal.valueOf(n), 2, RoundingMode.DOWN);
        if (parcela.signum() <= 0) {
            throw new BusinessException("Valor pequeno demais para " + n + " parcelas.");
        }
        List<BigDecimal> out = new ArrayList<>();
        for (int i = 1; i < n; i++) {
            out.add(parcela);
        }
        out.add(total.subtract(parcela.multiply(BigDecimal.valueOf(n - 1))));
        return out;
    }

    /**
     * Situação de um plano em {@code hoje}. Funciona também com planos
     * importados pela metade (ex.: só as parcelas 3/10 e 4/10 chegaram): as
     * parcelas anteriores à primeira conhecida contam como pagas, e as que
     * faltam são estimadas pelo valor da parcela.
     */
    static InstallmentResponse toResponse(InstallmentPlan plan, List<Transaction> parcelas, LocalDate hoje) {
        int total = plan.getTotalParcelas();
        List<Transaction> ordenadas = parcelas.stream()
                .sorted(Comparator.comparing(Transaction::getParcelaNumero)).toList();
        BigDecimal valorParcela = ordenadas.isEmpty()
                ? plan.getValorTotal().divide(BigDecimal.valueOf(total), 2, RoundingMode.DOWN)
                : ordenadas.getFirst().getValor();

        List<Transaction> pagas = ordenadas.stream().filter(t -> !t.getData().isAfter(hoje)).toList();
        int parcelasPagas = pagas.stream().mapToInt(Transaction::getParcelaNumero).max().orElse(0);
        BigDecimal pagoConhecido = pagas.stream().map(Transaction::getValor).reduce(ZERO, BigDecimal::add);
        BigDecimal valorPago = pagoConhecido.add(valorParcela.multiply(BigDecimal.valueOf(parcelasPagas - pagas.size())))
                .min(plan.getValorTotal());

        Transaction proxima = ordenadas.stream().filter(t -> t.getData().isAfter(hoje)).findFirst().orElse(null);
        Transaction ultimaConhecida = ordenadas.isEmpty() ? null : ordenadas.getLast();
        LocalDate ultimaParcela = ultimaConhecida == null
                ? plan.getDataCompra().plusMonths(total - 1)
                : ultimaConhecida.getData().plusMonths(total - ultimaConhecida.getParcelaNumero());
        LocalDate proximaData = proxima != null ? proxima.getData()
                : parcelasPagas < total && ultimaConhecida != null
                        ? ultimaConhecida.getData().plusMonths(1) : null;
        Status status = parcelasPagas >= total ? Status.FINALIZADO : Status.ATIVO;

        Account a = plan.getAccount();
        Category c = ordenadas.isEmpty() ? null : ordenadas.getFirst().getCategory();
        return new InstallmentResponse(plan.getId(), plan.getDescricao(), a.getId(), a.getNome(), a.getInstituicao(),
                a.getMoeda(), c == null ? null : c.getId(), c == null ? null : c.getNome(),
                c == null ? null : c.getIcone(), plan.getDataCompra(), plan.getValorTotal(), total, valorParcela,
                parcelasPagas, valorPago, plan.getValorTotal().subtract(valorPago).max(ZERO), proximaData,
                ultimaParcela, status);
    }

    /**
     * Resumo por moeda, só dos parcelamentos em andamento.
     *
     * @param doMes soma das parcelas que caem no mês corrente, por moeda
     */
    static List<InstallmentSummary> summaries(List<InstallmentResponse> itens, Map<Moeda, BigDecimal> doMes) {
        Map<Moeda, List<InstallmentResponse>> porMoeda = itens.stream()
                .filter(i -> i.status() == Status.ATIVO)
                .collect(Collectors.groupingBy(InstallmentResponse::moeda, TreeMap::new, Collectors.toList()));
        return porMoeda.entrySet().stream().map(e -> {
            List<InstallmentResponse> l = e.getValue();
            BigDecimal total = l.stream().map(InstallmentResponse::valorTotal).reduce(ZERO, BigDecimal::add);
            BigDecimal pago = l.stream().map(InstallmentResponse::valorPago).reduce(ZERO, BigDecimal::add);
            YearMonth ultima = l.stream().map(i -> YearMonth.from(i.ultimaParcela()))
                    .max(Comparator.naturalOrder()).orElse(null);
            return new InstallmentSummary(e.getKey(), l.size(), total, pago, total.subtract(pago),
                    total.signum() == 0 ? ZERO : pago.multiply(HUNDRED).divide(total, 2, RoundingMode.HALF_UP),
                    ultima, doMes.getOrDefault(e.getKey(), ZERO));
        }).toList();
    }
}
