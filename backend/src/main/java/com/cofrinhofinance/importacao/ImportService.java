package com.cofrinhofinance.importacao;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountService;
import com.cofrinhofinance.category.Category;
import com.cofrinhofinance.category.CategoryRepository;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.Texto;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.importacao.ImportDtos.Arquivo;
import com.cofrinhofinance.importacao.ImportDtos.ConfirmarRequest;
import com.cofrinhofinance.importacao.ImportDtos.ItemImportar;
import com.cofrinhofinance.importacao.ImportDtos.ItemPrevia;
import com.cofrinhofinance.importacao.ImportDtos.Parecido;
import com.cofrinhofinance.importacao.ImportDtos.Previa;
import com.cofrinhofinance.importacao.ImportDtos.Resultado;
import com.cofrinhofinance.importacao.ImportDtos.Resumo;
import com.cofrinhofinance.importacao.ImportDtos.Status;
import com.cofrinhofinance.transaction.Origem;
import com.cofrinhofinance.transaction.Transaction;
import com.cofrinhofinance.transaction.TransactionRepository;
import com.cofrinhofinance.transaction.TransactionService;

/**
 * Importação de extratos em duas etapas: a prévia não grava nada (mostra o que
 * é novo, o que já existe e a categoria sugerida); a confirmação grava só o que
 * você escolheu. Reimportar o mesmo extrato não duplica (id externo único por conta).
 */
@Service
public class ImportService {

    /** "Pagamento de fatura": entra oculto para o mesmo dinheiro não contar como gasto duas vezes. */
    private static final Pattern PAGAMENTO_FATURA = Pattern.compile(
            "\\b(pagamento|pgto|pag)\\b.*\\bfatura\\b|\\bfatura\\b.*\\b(paga|pagamento|pgto)\\b|\\bpagamento recebido\\b|\\bpagamento efetuado\\b");

    /** Quanto tempo de histórico ensina as sugestões de categoria. */
    private static final int MESES_HISTORICO = 18;
    /** Janela para achar o mesmo lançamento registrado à mão (o banco às vezes lança no dia seguinte). */
    private static final int DIAS_PARECIDO = 3;

    private final AccountService accounts;
    private final CategoryRepository categories;
    private final TransactionRepository transactions;
    private final TransactionService transactionService;
    private final Clock clock;

    public ImportService(AccountService accounts, CategoryRepository categories, TransactionRepository transactions,
            TransactionService transactionService, Clock clock) {
        this.accounts = accounts;
        this.categories = categories;
        this.transactions = transactions;
        this.transactionService = transactionService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Previa previaOfx(Long ownerId, Long accountId, byte[] arquivo) {
        Account account = accounts.require(ownerId, accountId);
        OfxParser.OfxExtrato ofx = OfxParser.parse(arquivo);
        Arquivo info = new Arquivo(ofx.banco(), ofx.conta(), ofx.moeda(), ofx.cartao(), ofx.inicio(), ofx.fim(),
                ofx.saldo(), ofx.saldoEm());

        List<String> avisos = new ArrayList<>();
        if (ofx.moeda() != null && !ofx.moeda().equalsIgnoreCase(account.getMoeda().name())) {
            avisos.add("O extrato está em " + ofx.moeda() + ", mas a conta \"" + account.getNome() + "\" é em "
                    + account.getMoeda() + ". Confira se escolheu a conta certa.");
        }
        if (ofx.cartao() && !account.isCartao()) {
            avisos.add("Este é um extrato de cartão de crédito, mas \"" + account.getNome() + "\" não é um cartão.");
        } else if (!ofx.cartao() && account.isCartao()) {
            avisos.add("Este é um extrato de conta, mas \"" + account.getNome() + "\" é um cartão.");
        }
        if (ofx.linhas().isEmpty()) {
            avisos.add("O arquivo não tem lançamentos no período.");
        }
        return previa(ownerId, account, ofx.linhas(), info, avisos);
    }

    /** Prévia de linhas já lidas (OFX ou Open Finance). */
    @Transactional(readOnly = true)
    public Previa previa(Long ownerId, Account account, List<ExtratoLinha> linhas, Arquivo info, List<String> avisos) {
        CategorySuggester sugestor = sugestor(ownerId);
        Map<Long, String> icones = new java.util.HashMap<>();
        categories.findByOwnerIdOrderByTipoAscNomeAsc(ownerId).forEach(c -> icones.put(c.getId(), c.getIcone()));
        Set<String> existentes = linhas.isEmpty() ? Set.of()
                : new HashSet<>(transactions.idsExternosExistentes(account.getId(),
                        linhas.stream().map(ExtratoLinha::idExterno).toList()));
        List<Transaction> manuais = candidatosAParecido(account, linhas);
        Set<Long> usados = new HashSet<>();

        List<ItemPrevia> itens = new ArrayList<>();
        for (ExtratoLinha l : linhas.stream().sorted(Comparator.comparing(ExtratoLinha::data).reversed()).toList()) {
            Tipo tipo = l.valor().signum() < 0 ? Tipo.DESPESA : Tipo.RECEITA;
            BigDecimal valor = l.valor().abs();
            CategorySuggester.Sugestao s = sugestor.sugerir(l.descricao(), tipo);
            Status status = Status.NOVO;
            Parecido parecido = null;
            if (existentes.contains(l.idExterno())) {
                status = Status.JA_IMPORTADO;
            } else {
                Transaction m = parecido(manuais, usados, l.data(), tipo, valor);
                if (m != null) {
                    status = Status.PARECIDO;
                    parecido = new Parecido(m.getId(), m.getDescricao(), m.getData(), m.getOrigem().name());
                }
            }
            boolean oculta = PAGAMENTO_FATURA.matcher(Texto.normalize(l.descricao())).find();
            itens.add(new ItemPrevia(l.idExterno(), l.data(), valor, tipo, l.descricao(),
                    s.categoria() == null ? null : s.categoria().id(),
                    s.categoria() == null ? null : s.categoria().nome(),
                    s.categoria() == null ? null : icones.get(s.categoria().id()),
                    s.motivo(), status, parecido, oculta));
        }

        BigDecimal saldoCofrinho = null;
        if (info != null && info.saldoBanco() != null && info.saldoEm() != null && !account.isCartao()) {
            BigDecimal novos = itens.stream()
                    .filter(i -> i.status() == Status.NOVO && !i.data().isAfter(info.saldoEm()))
                    .map(i -> i.tipo() == Tipo.RECEITA ? i.valor() : i.valor().negate())
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            saldoCofrinho = account.getSaldoInicial().add(transactions.netMovement(account.getId(), info.saldoEm())).add(novos);
        }

        Resumo resumo = new Resumo(
                (int) itens.stream().filter(i -> i.status() == Status.NOVO).count(),
                (int) itens.stream().filter(i -> i.status() == Status.JA_IMPORTADO).count(),
                (int) itens.stream().filter(i -> i.status() == Status.PARECIDO).count(),
                soma(itens, Tipo.RECEITA), soma(itens, Tipo.DESPESA));
        return new Previa(account.getId(), account.getNome(), account.getMoeda(), account.isCartao(), info, avisos,
                saldoCofrinho, resumo, itens);
    }

    @Transactional
    public Resultado confirmar(Long ownerId, ConfirmarRequest req, Origem origem) {
        Account account = accounts.require(ownerId, req.accountId());
        String prefixo = origem == Origem.OFX ? "ofx:" : "pluggy:";
        Map<Long, Category> cats = categories.findByIdInAndOwnerId(
                req.itens().stream().map(ItemImportar::categoryId).collect(Collectors.toSet()), ownerId)
                .stream().collect(Collectors.toMap(Category::getId, Function.identity()));
        Set<String> vistos = new HashSet<>();
        int importadas = 0;
        int jaExistiam = 0;
        int ligadas = 0;
        for (ItemImportar i : req.itens()) {
            if (!i.idExterno().startsWith(prefixo)) {
                throw new BusinessException("Lançamento \"" + i.descricao() + "\" não veio deste tipo de importação.");
            }
            Category c = cats.get(i.categoryId());
            if (c == null) {
                throw new BusinessException("Categoria " + i.categoryId() + " não encontrada.");
            }
            if (!vistos.add(i.idExterno())) {
                continue;
            }
            Transaction t = transactionService.importar(account, c, i.tipo(), i.valor(), i.descricao(), i.data(), origem,
                    i.idExterno(), Boolean.TRUE.equals(i.oculta()));
            if (t == null) {
                jaExistiam++;
            } else {
                importadas++;
                if (t.getRecurringPayment() != null) {
                    ligadas++;
                }
            }
        }
        return new Resultado(importadas, jaExistiam, ligadas);
    }

    /** Resultado de uma importação automática (Open Finance). */
    public record Automatica(int importadas, int parecidas, int jaExistiam) {
    }

    /**
     * Importa sem revisão: só o que é NOVO, com a categoria sugerida. O que parece
     * já ter sido lançado à mão (mesmo valor, data próxima) fica de fora, para não duplicar.
     */
    @Transactional
    public Automatica importarAutomatico(Long ownerId, Account account, List<ExtratoLinha> linhas, Origem origem) {
        Previa p = previa(ownerId, account, linhas, null, new ArrayList<>());
        Map<Long, Category> cats = categories.findByIdInAndOwnerId(p.itens().stream().map(ItemPrevia::categoryId)
                        .filter(java.util.Objects::nonNull).collect(Collectors.toSet()), ownerId)
                .stream().collect(Collectors.toMap(Category::getId, Function.identity()));
        int importadas = 0;
        for (ItemPrevia i : p.itens()) {
            Category c = i.categoryId() == null ? null : cats.get(i.categoryId());
            if (i.status() == Status.NOVO && c != null
                    && transactionService.importar(account, c, i.tipo(), i.valor(), i.descricao(), i.data(), origem,
                            i.idExterno(), i.oculta()) != null) {
                importadas++;
            }
        }
        return new Automatica(importadas, p.resumo().parecidos(), p.resumo().jaImportados());
    }

    private CategorySuggester sugestor(Long ownerId) {
        List<CategorySuggester.Cat> cats = categories.findByOwnerIdOrderByTipoAscNomeAsc(ownerId).stream()
                .map(c -> new CategorySuggester.Cat(c.getId(), c.getNome(), c.getTipo())).toList();
        List<CategorySuggester.Historico> hist = transactions
                .historicoDeCategorias(ownerId, LocalDate.now(clock).minusMonths(MESES_HISTORICO)).stream()
                .map(r -> new CategorySuggester.Historico((String) r[0], (Long) r[1], (Tipo) r[2])).toList();
        return new CategorySuggester(cats, hist);
    }

    /** Lançamentos sem id externo (à mão ou pelo bot) no período do extrato. */
    private List<Transaction> candidatosAParecido(Account account, List<ExtratoLinha> linhas) {
        if (linhas.isEmpty()) {
            return List.of();
        }
        LocalDate de = linhas.stream().map(ExtratoLinha::data).min(LocalDate::compareTo).orElseThrow();
        LocalDate ate = linhas.stream().map(ExtratoLinha::data).max(LocalDate::compareTo).orElseThrow();
        return transactions.findByAccountIdAndDataBetweenOrderByDataDescIdDesc(account.getId(),
                de.minusDays(DIAS_PARECIDO), ate.plusDays(DIAS_PARECIDO)).stream()
                .filter(t -> t.getIdExterno() == null && t.getTransferId() == null)
                .toList();
    }

    /** Mesmo tipo e valor, data a até 3 dias; cada lançamento manual casa com uma linha só (o mais próximo). */
    private static Transaction parecido(List<Transaction> manuais, Set<Long> usados, LocalDate data, Tipo tipo,
            BigDecimal valor) {
        Transaction melhor = null;
        long melhorDist = Long.MAX_VALUE;
        for (Transaction t : manuais) {
            if (usados.contains(t.getId()) || t.getTipo() != tipo || t.getValor().compareTo(valor) != 0) {
                continue;
            }
            long dist = Math.abs(t.getData().toEpochDay() - data.toEpochDay());
            if (dist <= DIAS_PARECIDO && dist < melhorDist) {
                melhor = t;
                melhorDist = dist;
            }
        }
        if (melhor != null) {
            usados.add(melhor.getId());
        }
        return melhor;
    }

    private static BigDecimal soma(List<ItemPrevia> itens, Tipo tipo) {
        return itens.stream().filter(i -> i.status() == Status.NOVO && i.tipo() == tipo)
                .map(ItemPrevia::valor).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
