package com.cofrinhofinance.telegram;

import com.cofrinhofinance.common.validacao.Limites;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountRepository;
import com.cofrinhofinance.account.AccountRequest;
import com.cofrinhofinance.account.AccountResponse;
import com.cofrinhofinance.account.AccountService;
import com.cofrinhofinance.category.CategoryResponse;
import com.cofrinhofinance.category.CategoryService;
import com.cofrinhofinance.category.IconeCatalogo;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.ConflictException;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.MoneyFormat;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentRequest;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentResponse;
import com.cofrinhofinance.installment.InstallmentPlan;
import com.cofrinhofinance.installment.InstallmentService;
import com.cofrinhofinance.openfinance.OpenFinanceService;
import com.cofrinhofinance.pote.PoteMovimento;
import com.cofrinhofinance.pote.PoteService;
import com.cofrinhofinance.telegram.CommandParser.Command;
import com.cofrinhofinance.transaction.Origem;
import com.cofrinhofinance.transaction.Transaction;
import com.cofrinhofinance.transaction.TransactionRepository;
import com.cofrinhofinance.transaction.TransactionRequest;
import com.cofrinhofinance.transaction.TransactionService;

/**
 * Executa os comandos do bot para um owner e devolve o texto da resposta.
 * Usa os mesmos serviços (e validações) da API REST.
 */
@Service
class BotService {

    private static final Logger log = LoggerFactory.getLogger(BotService.class);
    private static final int MAX_CATEGORY_WORDS = 3;
    private static final int MAX_PARCELAS = Limites.PARCELAS_MAXIMAS;
    private static final Pattern PARCELAS = Pattern.compile("(\\d{1,3})[xX]");
    private static final Duration JANELA_DESFAZER = Duration.ofHours(24);
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    static final String HELP = """
            🤖 Comandos do cofrinho-finance

            /gasto <valor> <categoria> [descrição]
            /entrada <valor> <categoria> [descrição]
              ex.: /gasto 25,90 Mercado feira da semana
              Para outra conta, inclua @conta: /gasto 12 Transporte @Wise

            /parcelado <valor total> <N>x <categoria> [descrição]
              ex.: /parcelado 1200 10x Eletrônicos fone novo
              (vai para o primeiro cartão; use @conta para outro)
            /desfazer: apaga o último lançamento (ou aporte em pote) feito pelo bot

            /resumo [mês]: entradas, saídas e destaque do mês
              ex.: /resumo ou /resumo novembro
            /fatura [@cartão]: faturas dos cartões
            /assinaturas: assinaturas ativas e próximas cobranças
            /patrimonio: total em reais e euros, reserva e vencimentos
            /pote [nome valor]: lista os potes ou guarda/retira
              ex.: /pote viagem 200 ou /pote viagem -50
            /sincronizar: busca os lançamentos dos bancos conectados

            /categorias: lista as categorias
            /add_categoria <nome> <despesa|receita>
            /contas: contas e saldo atual
            /add_conta <nome> <BRL|EUR|USD>
            /help: esta ajuda""";

    private final AccountService accountService;
    private final AccountRepository accounts;
    private final CategoryService categories;
    private final TransactionService transactions;
    private final TransactionRepository transactionRepo;
    private final InstallmentService installments;
    private final OpenFinanceService openFinance;
    private final BotReports reports;
    private final BotPatrimonio patrimonio;
    private final BotPotes potes;
    private final PoteService poteService;
    private final Clock clock;

    BotService(AccountService accountService, AccountRepository accounts, CategoryService categories,
               TransactionService transactions, TransactionRepository transactionRepo,
               InstallmentService installments, OpenFinanceService openFinance, BotReports reports,
               BotPatrimonio patrimonio, BotPotes potes, PoteService poteService, Clock clock) {
        this.accountService = accountService;
        this.accounts = accounts;
        this.categories = categories;
        this.transactions = transactions;
        this.transactionRepo = transactionRepo;
        this.installments = installments;
        this.openFinance = openFinance;
        this.reports = reports;
        this.patrimonio = patrimonio;
        this.potes = potes;
        this.poteService = poteService;
        this.clock = clock;
    }

    String handle(Long ownerId, String text) {
        Optional<Command> parsed = CommandParser.parse(text);
        if (parsed.isEmpty()) {
            return "Não entendi 🤔 Use /help para ver os comandos.";
        }
        Command cmd = parsed.get();
        try {
            return switch (cmd.name()) {
                case "gasto", "despesa" -> register(ownerId, cmd, Tipo.DESPESA);
                case "entrada", "receita" -> register(ownerId, cmd, Tipo.RECEITA);
                case "categorias" -> listCategories(ownerId);
                case "add-categoria" -> addCategory(ownerId, cmd);
                case "contas" -> listAccounts(ownerId);
                case "add-conta" -> addAccount(ownerId, cmd);
                case "parcelado", "parcela", "parcelar" -> installment(ownerId, cmd);
                case "desfazer" -> undo(ownerId);
                case "resumo" -> reports.resumo(ownerId, cmd.args());
                case "fatura", "faturas" -> reports.fatura(ownerId, cmd.account());
                case "assinaturas" -> reports.assinaturas(ownerId);
                case "patrimonio", "patrimônio" -> patrimonio.patrimonio(ownerId);
                case "pote", "potes" -> potes.handle(ownerId, cmd.args());
                case "sincronizar", "sync" -> sync(ownerId);
                case "help", "start", "ajuda" -> HELP;
                default -> "Comando /" + cmd.name() + " não existe. Use /help para ver os comandos.";
            };
        } catch (IllegalArgumentException | BusinessException | NotFoundException | ConflictException e) {
            return "❌ " + e.getMessage();
        }
    }

    // ------------------------------------------------------------ lançamentos

    private String register(Long ownerId, Command cmd, Tipo tipo) {
        String verbo = tipo == Tipo.DESPESA ? "gasto" : "entrada";
        if (cmd.args().size() < 2) {
            return "Uso: /" + verbo + " <valor> <categoria> [descrição]\nex.: /" + verbo
                    + (tipo == Tipo.DESPESA ? " 25,90 Mercado feira" : " 1500 Salário");
        }
        BigDecimal valor = CommandParser.parseAmount(cmd.args().get(0));
        List<String> rest = cmd.args().subList(1, cmd.args().size());

        Account account = resolveAccount(ownerId, cmd.account());
        CategoryMatch match = matchCategory(ownerId, rest, tipo);
        String descricao = match.descricao() == null ? null : truncate(match.descricao());

        transactions.create(ownerId,
                new TransactionRequest(account.getId(), match.category().id(), tipo, valor, descricao, null),
                Origem.TELEGRAM);

        String label = tipo == Tipo.DESPESA ? "Gasto" : "Entrada";
        String reply = "✅ " + label + " de " + MoneyFormat.format(valor, account.getMoeda())
                + " em " + match.category().nome() + " registrad" + (tipo == Tipo.DESPESA ? "o" : "a");
        if (accounts.findByOwnerIdOrderByIdAsc(ownerId).size() > 1) {
            reply += " (" + account.getNome() + ")";
        }
        return reply;
    }

    private String installment(Long ownerId, Command cmd) {
        if (cmd.args().size() < 3) {
            return "Uso: /parcelado <valor total> <N>x <categoria> [descrição]\nex.: /parcelado 1200 10x Eletrônicos fone novo";
        }
        BigDecimal valor = CommandParser.parseAmount(cmd.args().get(0));
        Matcher m = PARCELAS.matcher(cmd.args().get(1));
        if (!m.matches()) {
            throw new IllegalArgumentException("Informe o número de parcelas como 10x (de 2x a " + MAX_PARCELAS + "x).");
        }
        int n = Integer.parseInt(m.group(1));
        if (n < 2 || n > MAX_PARCELAS) {
            throw new IllegalArgumentException("O número de parcelas vai de 2x a " + MAX_PARCELAS + "x.");
        }
        if (valor.compareTo(new BigDecimal("0.01").multiply(BigDecimal.valueOf(n))) < 0) {
            throw new IllegalArgumentException("Valor pequeno demais para " + n + " parcelas.");
        }
        Account account = cmd.account() != null ? resolveAccount(ownerId, cmd.account()) : defaultCard(ownerId);
        CategoryMatch match = matchCategory(ownerId, cmd.args().subList(2, cmd.args().size()), Tipo.DESPESA);
        String descricao = truncate(match.descricao() != null ? match.descricao() : match.category().nome());

        InstallmentResponse r = installments.create(ownerId,
                new InstallmentRequest(account.getId(), match.category().id(), descricao, valor, n, null),
                Origem.TELEGRAM);
        return "✅ " + descricao + ": " + n + "x de " + MoneyFormat.format(r.valorParcela(), account.getMoeda())
                + " em " + match.category().nome() + " (" + account.getNome() + ")"
                + "\nTotal " + MoneyFormat.format(r.valorTotal(), account.getMoeda())
                + " · última parcela em " + r.ultimaParcela().format(DATA);
    }

    /** Para parcelados: o primeiro cartão; sem cartões, a conta padrão. */
    private Account defaultCard(Long ownerId) {
        return accounts.findByOwnerIdOrderByIdAsc(ownerId).stream().filter(Account::isCartao).findFirst()
                .orElseGet(() -> resolveAccount(ownerId, null));
    }

    /** Apaga o último lançamento feito pelo bot (o parcelamento inteiro, se for parcela), até 24h depois. */
    private String undo(Long ownerId) {
        Instant limite = Instant.now(clock).minus(JANELA_DESFAZER);
        Optional<Transaction> last = transactionRepo.findFirstByAccountOwnerIdAndOrigemOrderByIdDesc(ownerId, Origem.TELEGRAM)
                .filter(t -> !t.getCriadoEm().isBefore(limite));
        Optional<PoteMovimento> aporte = poteService.ultimoDoBot(ownerId).filter(m -> !m.getCriadoEm().isBefore(limite));
        // o mais recente dos dois
        if (aporte.isPresent() && (last.isEmpty() || aporte.get().getCriadoEm().isAfter(last.get().getCriadoEm()))) {
            PoteMovimento m = aporte.get();
            var pote = poteService.pote(ownerId, m.getPoteId());
            poteService.desfazer(ownerId, m.getPoteId(), m.getId());
            return "↩️ Desfeito: " + (m.getValor().signum() > 0 ? "guardado " : "retirado ")
                    + MoneyFormat.format(m.getValor().abs(), pote.getMoeda()) + " no pote " + pote.getNome();
        }
        if (last.isEmpty()) {
            return "Nada para desfazer: nenhum lançamento feito pelo bot nas últimas 24 horas.";
        }
        Transaction t = last.get();
        Moeda moeda = t.getAccount().getMoeda();
        if (t.getInstallmentPlan() != null) {
            InstallmentPlan plan = t.getInstallmentPlan();
            installments.delete(ownerId, plan.getId());
            return "↩️ Parcelamento desfeito: " + plan.getDescricao() + " ("
                    + MoneyFormat.format(plan.getValorTotal(), moeda) + " em " + plan.getTotalParcelas() + "x)";
        }
        transactions.delete(ownerId, t.getId());
        String tipo = t.getTipo() == Tipo.DESPESA ? "gasto" : "entrada";
        String desc = t.getDescricao() == null ? "" : " (" + t.getDescricao() + ")";
        return "↩️ Desfeito: " + tipo + " de " + MoneyFormat.format(t.getValor(), moeda) + " em "
                + t.getCategory().getNome() + desc;
    }

    // ---------------------------------------------------------- open finance

    private String sync(Long ownerId) {
        OpenFinanceService.Status st = openFinance.status(ownerId);
        if (!st.configurado()) {
            return "A conexão com bancos (Open Finance) não está ativada neste servidor.";
        }
        if (st.conexoes().isEmpty()) {
            return "Nenhum banco conectado. Conecte pelo app, em Importar → Conectar banco.";
        }
        StringBuilder sb = new StringBuilder("🏦 Sincronização");
        for (OpenFinanceService.Conexao c : st.conexoes()) {
            String banco = c.banco() == null ? "Banco" : c.banco();
            try {
                OpenFinanceService.Sincronizacao r = openFinance.sincronizar(ownerId, c.id());
                sb.append("\n• ").append(banco).append(": ")
                        .append(r.importadas() == 0 ? "nada novo" : r.importadas() == 1 ? "1 lançamento novo"
                                : r.importadas() + " lançamentos novos");
                r.avisos().forEach(a -> sb.append("\n  ⚠️ ").append(a));
            } catch (BusinessException | NotFoundException e) {
                sb.append("\n• ").append(banco).append(": ❌ ").append(e.getMessage());
            }
        }
        return sb.toString();
    }

    /** Conta indicada com @conta ou, sem ela, a conta padrão (a mais antiga). */
    private Account resolveAccount(Long ownerId, String ref) {
        List<Account> all = accounts.findByOwnerIdOrderByIdAsc(ownerId);
        if (all.isEmpty()) {
            throw new BusinessException("Você ainda não tem contas. Crie uma com /add_conta Nubank BRL");
        }
        if (ref == null) {
            return all.getFirst();
        }
        String wanted = CommandParser.normalize(ref);
        return all.stream()
                .filter(a -> CommandParser.normalize(a.getNome()).equals(wanted))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Conta \"" + ref + "\" não encontrada. Suas contas: "
                        + all.stream().map(Account::getNome).collect(Collectors.joining(", "))));
    }

    private record CategoryMatch(CategoryResponse category, String descricao) {
    }

    /** Casa o maior prefixo (até 3 palavras) com uma categoria do tipo; o resto é a descrição. */
    private CategoryMatch matchCategory(Long ownerId, List<String> words, Tipo tipo) {
        List<CategoryResponse> options = categories.list(ownerId, tipo);
        for (int n = Math.min(MAX_CATEGORY_WORDS, words.size()); n >= 1; n--) {
            String candidate = CommandParser.normalize(String.join(" ", words.subList(0, n)));
            for (CategoryResponse c : options) {
                if (CommandParser.normalize(c.nome()).equals(candidate)) {
                    String desc = n < words.size() ? String.join(" ", words.subList(n, words.size())) : null;
                    return new CategoryMatch(c, desc);
                }
            }
        }
        String tipoTxt = tipo == Tipo.DESPESA ? "despesa" : "receita";
        throw new NotFoundException("Categoria \"" + words.getFirst() + "\" não encontrada.\n"
                + "Categorias de " + tipoTxt + ": "
                + options.stream().map(CategoryResponse::nome).collect(Collectors.joining(", "))
                + "\nPara criar: /add_categoria " + words.getFirst() + " " + tipoTxt);
    }

    // ------------------------------------------------------------- categorias

    private String listCategories(Long ownerId) {
        List<CategoryResponse> all = categories.list(ownerId, null);
        return "📂 Despesas: " + names(all, Tipo.DESPESA) + "\n💵 Receitas: " + names(all, Tipo.RECEITA);
    }

    private static String names(List<CategoryResponse> all, Tipo tipo) {
        String s = all.stream().filter(c -> c.tipo() == tipo)
                .map(c -> IconeCatalogo.comEmoji(c.icone(), c.nome()))
                .collect(Collectors.joining(", "));
        return s.isEmpty() ? "(nenhuma)" : s;
    }

    private String addCategory(Long ownerId, Command cmd) {
        if (cmd.args().size() < 2) {
            return "Uso: /add_categoria <nome> <despesa|receita>\nex.: /add_categoria Pet despesa";
        }
        String tipoArg = CommandParser.normalize(cmd.args().getLast());
        Tipo tipo = switch (tipoArg) {
            case "despesa", "gasto", "saida" -> Tipo.DESPESA;
            case "receita", "entrada" -> Tipo.RECEITA;
            default -> throw new IllegalArgumentException(
                    "Tipo \"" + cmd.args().getLast() + "\" inválido. Use despesa ou receita.");
        };
        String nome = String.join(" ", cmd.args().subList(0, cmd.args().size() - 1));
        CategoryResponse c = categories.create(ownerId, nome, tipo);
        return "✅ Categoria " + c.nome() + " (" + tipo.name().toLowerCase(Locale.ROOT) + ") criada";
    }

    // ----------------------------------------------------------------- contas

    private String listAccounts(Long ownerId) {
        List<AccountResponse> list = accountService.list(ownerId);
        if (list.isEmpty()) {
            return "Você ainda não tem contas. Crie uma com /add_conta Nubank BRL";
        }
        StringBuilder sb = new StringBuilder("💳 Suas contas:");
        for (int i = 0; i < list.size(); i++) {
            AccountResponse a = list.get(i);
            sb.append("\n• ").append(a.nome()).append(" (").append(a.moeda()).append("): ")
                    .append(MoneyFormat.format(a.saldoAtual(), a.moeda()));
            if (i == 0 && list.size() > 1) {
                sb.append(" ⭐ padrão");
            }
        }
        return sb.toString();
    }

    private String addAccount(Long ownerId, Command cmd) {
        if (cmd.args().size() < 2) {
            return "Uso: /add_conta <nome> <BRL|EUR|USD>\nex.: /add_conta Nubank BRL ou /add_conta Wise USD";
        }
        String moedaArg = cmd.args().getLast().toUpperCase(Locale.ROOT);
        Moeda moeda = Moeda.de(moedaArg).orElseThrow(() -> new IllegalArgumentException(
                "Moeda \"" + cmd.args().getLast() + "\" inválida. Use BRL, EUR ou USD."));
        String nome = String.join(" ", cmd.args().subList(0, cmd.args().size() - 1));
        if (nome.length() > 60) {
            throw new IllegalArgumentException("Nome da conta muito longo (máximo 60 caracteres).");
        }
        AccountResponse a = accountService.create(ownerId, new AccountRequest(nome, moeda, null));
        log.info("Conta {} criada pelo bot.", a.id());
        return "✅ Conta " + a.nome() + " (" + a.moeda() + ") criada";
    }

    /** Descrição longa: cortada em 140 com "…", como nas importações. */
    private static String truncate(String s) {
        return Limites.cortarDescricao(s);
    }
}
