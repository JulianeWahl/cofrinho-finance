package com.cofrinhofinance.telegram;

import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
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
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.ConflictException;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.MoneyFormat;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.telegram.CommandParser.Command;
import com.cofrinhofinance.transaction.Origem;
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
    private static final int MAX_DESCRICAO = 255;

    static final String HELP = """
            🤖 Comandos do cofrinho-finance

            /gasto <valor> <categoria> [descrição]
            /entrada <valor> <categoria> [descrição]
              ex.: /gasto 25,90 Mercado feira da semana
              Para outra conta, inclua @conta: /gasto 12 Transporte @Wise

            /categorias — lista as categorias
            /add_categoria <nome> <despesa|receita>
            /contas — contas e saldo atual
            /add_conta <nome> <BRL|EUR>
            /help — esta ajuda""";

    private final AccountService accountService;
    private final AccountRepository accounts;
    private final CategoryService categories;
    private final TransactionService transactions;

    BotService(AccountService accountService, AccountRepository accounts,
               CategoryService categories, TransactionService transactions) {
        this.accountService = accountService;
        this.accounts = accounts;
        this.categories = categories;
        this.transactions = transactions;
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
                case "categorias" -> listCategories();
                case "add-categoria" -> addCategory(cmd);
                case "contas" -> listAccounts(ownerId);
                case "add-conta" -> addAccount(ownerId, cmd);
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
        CategoryMatch match = matchCategory(rest, tipo);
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
    private CategoryMatch matchCategory(List<String> words, Tipo tipo) {
        List<CategoryResponse> options = categories.list(tipo);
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

    private String listCategories() {
        List<CategoryResponse> all = categories.list(null);
        return "📂 Despesas: " + names(all, Tipo.DESPESA) + "\n💵 Receitas: " + names(all, Tipo.RECEITA);
    }

    private static String names(List<CategoryResponse> all, Tipo tipo) {
        String s = all.stream().filter(c -> c.tipo() == tipo).map(CategoryResponse::nome)
                .collect(Collectors.joining(", "));
        return s.isEmpty() ? "(nenhuma)" : s;
    }

    private String addCategory(Command cmd) {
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
        CategoryResponse c = categories.create(nome, tipo);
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
            return "Uso: /add_conta <nome> <BRL|EUR>\nex.: /add_conta Nubank BRL";
        }
        String moedaArg = cmd.args().getLast().toUpperCase(Locale.ROOT);
        Moeda moeda;
        try {
            moeda = Moeda.valueOf(moedaArg);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Moeda \"" + cmd.args().getLast() + "\" inválida. Use BRL ou EUR.");
        }
        String nome = String.join(" ", cmd.args().subList(0, cmd.args().size() - 1));
        if (nome.length() > 60) {
            throw new IllegalArgumentException("Nome da conta muito longo (máximo 60 caracteres).");
        }
        AccountResponse a = accountService.create(ownerId, new AccountRequest(nome, moeda, null));
        log.info("Conta {} criada pelo bot.", a.id());
        return "✅ Conta " + a.nome() + " (" + a.moeda() + ") criada";
    }

    private static String truncate(String s) {
        return s.length() <= MAX_DESCRICAO ? s : s.substring(0, MAX_DESCRICAO);
    }
}
