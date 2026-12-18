package com.cofrinhofinance.telegram;

import com.cofrinhofinance.category.IconeCatalogo;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.Month;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.List;
import java.util.Locale;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountRepository;
import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryComparisonResponse;
import com.cofrinhofinance.analytics.AnalyticsDtos.CategoryDelta;
import com.cofrinhofinance.analytics.AnalyticsDtos.SummaryResponse;
import com.cofrinhofinance.analytics.AnalyticsService;
import com.cofrinhofinance.card.CardDtos.CardResponse;
import com.cofrinhofinance.card.CardDtos.InvoiceSummary;
import com.cofrinhofinance.card.CardService;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.MoneyFormat;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.insight.Insight;
import com.cofrinhofinance.insight.InsightService;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionListResponse;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionResponse;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionSummary;
import com.cofrinhofinance.recurring.SubscriptionService;

/** Consultas do bot: /fatura, /assinaturas e /resumo. Só leem dados. */
@Component
class BotReports {

    static final int MAX_ASSINATURAS = 15;
    private static final Locale PT_BR = Locale.of("pt", "BR");
    private static final DateTimeFormatter DIA = DateTimeFormatter.ofPattern("dd/MM");
    private static final Pattern MES_ANO = Pattern.compile("(\\d{1,2})(?:[/-](\\d{4}))?");
    private static final Pattern ANO_MES = Pattern.compile("(\\d{4})-(\\d{1,2})");

    private final AccountRepository accounts;
    private final CardService cards;
    private final SubscriptionService subscriptions;
    private final AnalyticsService analytics;
    private final InsightService insights;
    private final Clock clock;

    BotReports(AccountRepository accounts, CardService cards, SubscriptionService subscriptions,
               AnalyticsService analytics, InsightService insights, Clock clock) {
        this.accounts = accounts;
        this.cards = cards;
        this.subscriptions = subscriptions;
        this.analytics = analytics;
        this.insights = insights;
        this.clock = clock;
    }

    // ----------------------------------------------------------------- fatura

    String fatura(Long ownerId, String ref) {
        List<CardResponse> all = cards.list(ownerId);
        if (all.isEmpty()) {
            return "Você ainda não tem cartões. Cadastre um no app, em Cartões.";
        }
        List<CardResponse> escolhidos = all;
        if (ref != null) {
            String wanted = CommandParser.normalize(ref);
            escolhidos = all.stream().filter(c -> CommandParser.normalize(c.nome()).equals(wanted)).toList();
            if (escolhidos.isEmpty()) {
                throw new NotFoundException("Cartão \"" + ref + "\" não encontrado. Seus cartões: "
                        + all.stream().map(CardResponse::nome).collect(Collectors.joining(", ")));
            }
        }
        return escolhidos.stream().map(BotReports::cartao).collect(Collectors.joining("\n\n"));
    }

    private static String cartao(CardResponse c) {
        StringBuilder sb = new StringBuilder("💳 ").append(c.nome());
        InvoiceSummary fechada = c.faturaFechada();
        if (fechada != null) {
            sb.append("\n• Fatura fechada: ").append(MoneyFormat.format(fechada.total(), c.moeda()))
                    .append(", ").append(DailyNotices.quando(fechada.diasAteVencer(), fechada.vencimento()));
        }
        InvoiceSummary aberta = c.faturaAtual();
        if (aberta != null) {
            sb.append("\n• Fatura aberta: ").append(MoneyFormat.format(aberta.total(), c.moeda()))
                    .append(", fecha em ").append(aberta.fechamento().format(DIA))
                    .append(", vence em ").append(aberta.vencimento().format(DIA));
        }
        if (c.limite() != null) {
            sb.append("\nDisponível: ").append(MoneyFormat.format(c.disponivel(), c.moeda()))
                    .append(" de ").append(MoneyFormat.format(c.limite(), c.moeda()));
        }
        return sb.toString();
    }

    // ------------------------------------------------------------- assinaturas

    String assinaturas(Long ownerId) {
        SubscriptionListResponse r = subscriptions.list(ownerId);
        List<SubscriptionResponse> ativas = r.itens().stream().filter(SubscriptionResponse::ativo).toList();
        if (ativas.isEmpty()) {
            return "Nenhuma assinatura ativa. Cadastre no app, em Assinaturas (ou use \"Detectar\").";
        }
        String totais = r.resumos().stream().filter(s -> s.ativas() > 0)
                .map(s -> MoneyFormat.format(s.gastoMensal(), s.moeda()) + "/mês")
                .collect(Collectors.joining(" + "));
        int qtd = r.resumos().stream().mapToInt(SubscriptionSummary::ativas).sum();
        StringBuilder sb = new StringBuilder("🔁 ").append(qtd).append(qtd == 1 ? " assinatura ativa" : " assinaturas ativas")
                .append(" · ").append(totais);
        ativas.stream().limit(MAX_ASSINATURAS).forEach(s -> sb.append("\n• ").append(s.descricao()).append(": ")
                .append(MoneyFormat.format(s.valor(), s.moeda())).append(" ").append(proxima(s)));
        if (ativas.size() > MAX_ASSINATURAS) {
            sb.append("\n… e mais ").append(ativas.size() - MAX_ASSINATURAS);
        }
        return sb.toString();
    }

    private static String proxima(SubscriptionResponse s) {
        long d = s.diasAteProxima();
        if (d == 0) {
            return "hoje";
        }
        if (d == 1) {
            return "amanhã";
        }
        return "em " + s.proximaCobranca().format(DIA);
    }

    // ----------------------------------------------------------------- resumo

    String resumo(Long ownerId, List<String> args) {
        LocalDate hoje = LocalDate.now(clock);
        YearMonth mes = args.isEmpty() ? YearMonth.from(hoje) : parseMes(String.join(" ", args), hoje);
        if (mes.isAfter(YearMonth.from(hoje))) {
            throw new BusinessException(nomeMes(mes) + " ainda não chegou.");
        }
        List<Account> contas = accounts.findByOwnerIdOrderByIdAsc(ownerId);
        if (contas.isEmpty()) {
            return "Você ainda não tem contas. Crie uma com /add_conta Nubank BRL";
        }
        TreeSet<Moeda> moedas = contas.stream().map(Account::getMoeda).collect(Collectors.toCollection(TreeSet::new));
        LocalDate fim = mes.equals(YearMonth.from(hoje)) ? hoje : mes.atEndOfMonth();
        return moedas.stream().map(m -> resumoMoeda(ownerId, m, mes, fim, moedas.size() > 1))
                .collect(Collectors.joining("\n\n"));
    }

    private String resumoMoeda(Long ownerId, Moeda moeda, YearMonth mes, LocalDate fim, boolean mostrarMoeda) {
        SummaryResponse s = analytics.summary(ownerId, null, moeda, mes.atDay(1), fim);
        StringBuilder sb = new StringBuilder("📊 ").append(capitalizar(nomeMes(mes)));
        if (mostrarMoeda) {
            sb.append(" (").append(moeda).append(")");
        }
        sb.append("\nEntradas: ").append(MoneyFormat.format(s.totalEntradas(), moeda))
                .append("\nSaídas: ").append(MoneyFormat.format(s.totalSaidas(), moeda))
                .append("\nResultado: ").append(sinal(s.resultado())).append(MoneyFormat.format(s.resultado().abs(), moeda))
                .append("\nSaldo: ").append(MoneyFormat.format(s.saldo(), moeda));

        CategoryComparisonResponse cmp = analytics.categoryComparison(ownerId, null, moeda, mes, null, null, 3);
        if (!cmp.categorias().isEmpty()) {
            sb.append("\nMaiores gastos: ").append(cmp.categorias().stream()
                    .map(c -> IconeCatalogo.comEmoji(c.icone(), c.nome()) + " " + MoneyFormat.format(c.atual(), moeda) + variacao(c))
                    .collect(Collectors.joining(", ")));
        }
        Insight destaque = insights.insights(ownerId, null, moeda, mes).destaque();
        if (destaque != null) {
            sb.append("\n").append(destaque.emoji()).append(" ").append(destaque.titulo())
                    .append(": ").append(destaque.mensagem());
        }
        return sb.toString();
    }

    private static String variacao(CategoryDelta c) {
        if (c.variacaoPercentual() == null) {
            return "";
        }
        int p = c.variacaoPercentual().setScale(0, java.math.RoundingMode.HALF_UP).intValue();
        return p == 0 ? "" : " (" + (p > 0 ? "+" : "") + p + "%)";
    }

    private static String sinal(BigDecimal v) {
        return v.signum() < 0 ? "−" : v.signum() > 0 ? "+" : "";
    }

    /** "11", "11/2026", "11-2026", "2026-11", "novembro", "nov", "novembro 2025". */
    static YearMonth parseMes(String raw, LocalDate hoje) {
        String s = CommandParser.normalize(raw).trim();
        Matcher m = ANO_MES.matcher(s);
        if (m.matches()) {
            return mes(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)), raw);
        }
        m = MES_ANO.matcher(s);
        if (m.matches()) {
            return doAno(Integer.parseInt(m.group(1)), m.group(2), hoje, raw);
        }
        String[] partes = s.split("\\s+");
        if (partes.length <= 2) {
            for (Month month : Month.values()) {
                String nome = CommandParser.normalize(month.getDisplayName(TextStyle.FULL, PT_BR));
                if (nome.equals(partes[0]) || nome.substring(0, 3).equals(partes[0])) {
                    String ano = partes.length == 2 && partes[1].matches("\\d{4}") ? partes[1] : null;
                    if (partes.length == 2 && ano == null) {
                        break;
                    }
                    return doAno(month.getValue(), ano, hoje, raw);
                }
            }
        }
        throw new IllegalArgumentException("Mês \"" + raw + "\" não reconhecido. Use, por exemplo, /resumo 11/2026 ou /resumo novembro.");
    }

    /** Sem ano: o mês mais recente com esse número (em janeiro, "12" é dezembro do ano passado). */
    private static YearMonth doAno(int mes, String ano, LocalDate hoje, String raw) {
        if (ano != null) {
            return mes(Integer.parseInt(ano), mes, raw);
        }
        YearMonth ym = mes(hoje.getYear(), mes, raw);
        return ym.isAfter(YearMonth.from(hoje)) ? ym.minusYears(1) : ym;
    }

    private static YearMonth mes(int ano, int mes, String raw) {
        if (mes < 1 || mes > 12) {
            throw new IllegalArgumentException("Mês \"" + raw + "\" não reconhecido. Use, por exemplo, /resumo 11/2026 ou /resumo novembro.");
        }
        return YearMonth.of(ano, mes);
    }

    static String nomeMes(YearMonth m) {
        return m.getMonth().getDisplayName(TextStyle.FULL, PT_BR) + "/" + m.getYear();
    }

    private static String capitalizar(String s) {
        return s.substring(0, 1).toUpperCase(PT_BR) + s.substring(1);
    }
}
