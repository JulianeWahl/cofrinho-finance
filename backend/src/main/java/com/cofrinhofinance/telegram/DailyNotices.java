package com.cofrinhofinance.telegram;

import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.cofrinhofinance.card.CardDtos.CardResponse;
import com.cofrinhofinance.card.CardDtos.InvoiceSummary;
import com.cofrinhofinance.card.CardService;
import com.cofrinhofinance.common.MoneyFormat;
import com.cofrinhofinance.installment.InstallmentDtos.InstallmentResponse;
import com.cofrinhofinance.installment.InstallmentDtos.Status;
import com.cofrinhofinance.installment.InstallmentService;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;
import com.cofrinhofinance.patrimonio.Investimento;
import com.cofrinhofinance.patrimonio.InvestimentoService;
import com.cofrinhofinance.pote.PoteService;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionResponse;
import com.cofrinhofinance.recurring.SubscriptionService;

/**
 * Avisos diários pelo Telegram (padrão: 8h no fuso do app) para quem tem o chat ligado:
 * fatura fechada vencendo em até 3 dias, assinatura que cobra amanhã e última parcela
 * de um parcelamento, reserva que chegou na meta, investimento que vence em 30, 7 ou 1 dia ou hoje. Sem nada a avisar, nenhuma mensagem é enviada.
 */
@Component
class DailyNotices {

    private static final Logger log = LoggerFactory.getLogger(DailyNotices.class);
    static final int DIAS_FATURA = 3;
    /** Avisa o vencimento de investimento com esta antecedência (em dias). */
    static final java.util.Set<Long> DIAS_INVESTIMENTO = java.util.Set.of(30L, 7L, 1L, 0L);
    private static final DateTimeFormatter DIA = DateTimeFormatter.ofPattern("dd/MM");

    private final OwnerRepository owners;
    private final CardService cards;
    private final SubscriptionService subscriptions;
    private final InstallmentService installments;
    private final InvestimentoService investimentos;
    private final PoteService potes;
    private final TelegramSender sender;
    private final Clock clock;

    DailyNotices(OwnerRepository owners, CardService cards, SubscriptionService subscriptions,
                 InstallmentService installments, InvestimentoService investimentos, PoteService potes, TelegramSender sender,
                 Clock clock) {
        this.owners = owners;
        this.cards = cards;
        this.subscriptions = subscriptions;
        this.installments = installments;
        this.investimentos = investimentos;
        this.potes = potes;
        this.sender = sender;
        this.clock = clock;
    }

    @Scheduled(cron = "${app.telegram.avisos-cron:0 0 8 * * *}", zone = "${app.timezone:America/Sao_Paulo}")
    void enviarAvisos() {
        if (!sender.ativo()) {
            return;
        }
        for (Owner o : owners.findAll()) {
            if (o.getTelegramChatId() == null || o.isDesativado()) {
                continue;
            }
            try {
                String texto = mensagem(o.getId());
                if (texto != null && sender.enviar(o.getTelegramChatId(), texto)) {
                    log.info("Avisos diários enviados ao owner {}.", o.getId());
                }
            } catch (RuntimeException e) {
                log.warn("Falha ao montar os avisos do owner {} ({}).", o.getId(), e.getClass().getSimpleName());
            }
        }
    }

    /** O texto dos avisos de hoje, ou null se não há nada a avisar. */
    String mensagem(Long ownerId) {
        LocalDate hoje = LocalDate.now(clock);
        List<String> linhas = linhas(hoje, cards.list(ownerId),
                subscriptions.list(ownerId).itens(), installments.list(ownerId, Status.ATIVO).itens());
        linhas.addAll(vencimentos(hoje, investimentos.vencendo(ownerId)));
        potes.conferirReserva(ownerId).ifPresent(r -> linhas.add("🎉 Sua reserva de emergência chegou na meta: "
                + MoneyFormat.format(r.guardado(), r.moeda()) + " guardados"));
        if (linhas.isEmpty()) {
            return null;
        }
        return "☀️ Bom dia! Avisos do cofrinho:\n\n" + String.join("\n", linhas);
    }

    static List<String> linhas(LocalDate hoje, List<CardResponse> cartoes, List<SubscriptionResponse> assinaturas,
                               List<InstallmentResponse> parcelamentos) {
        List<String> out = new ArrayList<>();
        for (CardResponse c : cartoes) {
            InvoiceSummary f = c.faturaFechada();
            if (f != null && f.total().signum() > 0 && f.diasAteVencer() >= 0 && f.diasAteVencer() <= DIAS_FATURA) {
                out.add("💳 Fatura do " + c.nome() + " (" + MoneyFormat.format(f.total(), c.moeda()) + ") "
                        + quando(f.diasAteVencer(), f.vencimento()));
            }
        }
        for (SubscriptionResponse s : assinaturas) {
            if (s.ativo() && s.diasAteProxima() == 1) {
                out.add("🔁 " + s.descricao() + " cobra amanhã: " + MoneyFormat.format(s.valor(), s.moeda()));
            }
        }
        for (InstallmentResponse p : parcelamentos) {
            if (hoje.equals(p.ultimaParcela())) {
                out.add("🎉 Hoje é a última parcela de " + p.descricao() + " ("
                        + MoneyFormat.format(p.valorParcela(), p.moeda()) + ")");
            }
        }
        return out;
    }

    /** Investimentos que vencem daqui a 30, 7 ou 1 dia, ou hoje. */
    static List<String> vencimentos(LocalDate hoje, List<Investimento> investimentos) {
        List<String> out = new ArrayList<>();
        for (Investimento i : investimentos) {
            if (i.getVencimento() == null) {
                continue;
            }
            long dias = java.time.temporal.ChronoUnit.DAYS.between(hoje, i.getVencimento());
            if (DIAS_INVESTIMENTO.contains(dias)) {
                out.add("📅 " + i.getNome() + " (" + MoneyFormat.format(i.getValor(), i.getMoeda()) + ") "
                        + quando(dias, i.getVencimento()));
            }
        }
        return out;
    }

    static String quando(long dias, LocalDate data) {
        if (dias == 0) {
            return "vence hoje";
        }
        if (dias == 1) {
            return "vence amanhã";
        }
        return "vence em " + dias + " dias (" + data.format(DIA) + ")";
    }
}
