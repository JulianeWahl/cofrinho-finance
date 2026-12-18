package com.cofrinhofinance.telegram;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

import org.springframework.stereotype.Component;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.MoneyFormat;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Reserva;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Resumo;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Vencimento;
import com.cofrinhofinance.patrimonio.PatrimonioService;

/** /patrimonio: o total, reais × euros, a reserva e o próximo vencimento. */
@Component
class BotPatrimonio {

    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DIA = DateTimeFormatter.ofPattern("dd/MM");

    private final PatrimonioService patrimonio;

    BotPatrimonio(PatrimonioService patrimonio) {
        this.patrimonio = patrimonio;
    }

    String patrimonio(Long ownerId) {
        return texto(patrimonio.resumo(ownerId));
    }

    static String texto(Resumo r) {
        boolean vazio = r.contas().isEmpty() && r.porTipo().isEmpty();
        if (vazio) {
            return "Você ainda não tem contas nem investimentos. Cadastre pelo app, em Patrimônio.";
        }
        StringBuilder sb = new StringBuilder("💰 Patrimônio: ").append(MoneyFormat.format(r.totalBrl(), Moeda.BRL));
        if (r.variacaoMes() != null && r.variacaoMes().signum() != 0) {
            sb.append(" (").append(r.variacaoMes().signum() > 0 ? "+" : "−")
                    .append(MoneyFormat.format(r.variacaoMes().abs(), Moeda.BRL)).append(" no mês)");
        }
        if (r.eur().signum() != 0) {
            sb.append("\n• Em reais: ").append(MoneyFormat.format(r.brl(), Moeda.BRL)).append(pct(r.brl(), r.totalBrl()));
            sb.append("\n• Em euros: ").append(MoneyFormat.format(r.eur(), Moeda.EUR));
            if (r.eurEmBrl() != null) {
                sb.append(" = ").append(MoneyFormat.format(r.eurEmBrl(), Moeda.BRL)).append(pct(r.eurEmBrl(), r.totalBrl()));
            } else {
                sb.append(" (sem cotação agora, fora do total)");
            }
        }
        sb.append("\n\n🏦 Nas contas: ").append(soma(r.contasBrl(), r.contasEur()));
        sb.append("\n📈 Investido: ").append(soma(r.investidoBrl(), r.investidoEur()));

        Reserva res = r.reserva();
        if (res.itens() == 0) {
            sb.append("\n\n🛟 Reserva: escolha no app o que conta como reserva de emergência.");
        } else if (res.meses() == null) {
            sb.append("\n\n🛟 Reserva: ").append(MoneyFormat.format(res.valorBrl(), Moeda.BRL))
                    .append(" (ainda sem um mês completo de gastos para comparar)");
        } else {
            sb.append("\n\n🛟 Reserva: cobre ").append(meses(res.meses())).append(" de gastos (meta: ")
                    .append(res.metaMeses()).append(res.metaMeses() == 1 ? " mês)" : " meses)");
            if (res.meses() >= res.metaMeses()) {
                sb.append(" ✅");
            }
        }
        if (!r.vencimentos().isEmpty()) {
            Vencimento v = r.vencimentos().getFirst();
            sb.append("\n📅 Próximo vencimento: ").append(v.nome()).append(", ").append(v.data().format(DATA))
                    .append(" (").append(MoneyFormat.format(v.valor(), v.moeda())).append(")");
        }
        if (r.cotacao() != null && r.eur().signum() != 0) {
            sb.append("\n\nEuro a ").append(MoneyFormat.format(r.cotacao().valor().setScale(4, RoundingMode.HALF_UP), Moeda.BRL)
                    .replaceFirst(",(\\d{2})\\d{2}$", ",$1")).append(" (PTAX de ").append(r.cotacao().data().format(DIA))
                    .append(")");
        }
        return sb.toString();
    }

    private static String soma(BigDecimal brl, BigDecimal eur) {
        String s = MoneyFormat.format(brl, Moeda.BRL);
        return eur.signum() == 0 ? s : s + " + " + MoneyFormat.format(eur, Moeda.EUR);
    }

    private static String pct(BigDecimal parte, BigDecimal total) {
        if (total.signum() <= 0) {
            return "";
        }
        long p = Math.round(parte.doubleValue() / total.doubleValue() * 100);
        return " (" + p + "%)";
    }

    private static String meses(double m) {
        DecimalFormat f = new DecimalFormat("0.#", DecimalFormatSymbols.getInstance(Locale.of("pt", "BR")));
        return f.format(m) + (m == 1.0 ? " mês" : " meses");
    }
}
