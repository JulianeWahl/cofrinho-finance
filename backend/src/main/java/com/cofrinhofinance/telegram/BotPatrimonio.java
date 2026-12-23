package com.cofrinhofinance.telegram;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.cofrinhofinance.cambio.Cambio;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.MoneyFormat;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.PorMoeda;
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
        // cada moeda na sua linha, sem conversão; a soma em reais vem depois, dizendo a cotação
        StringBuilder sb = new StringBuilder("💰 Patrimônio");
        for (PorMoeda m : r.porMoeda()) {
            sb.append("\n• ").append(MoneyFormat.format(m.total(), m.moeda()));
            if (m.variacaoMes() != null && m.variacaoMes().signum() != 0) {
                sb.append(" (").append(m.variacaoMes().signum() > 0 ? "+" : "−")
                        .append(MoneyFormat.format(m.variacaoMes().abs(), m.moeda())).append(" no mês)");
            }
        }
        if (r.porMoeda().size() > 1) {
            sb.append("\n≈ ").append(MoneyFormat.format(r.totalBrl(), Moeda.BRL)).append(" somando pela ")
                    .append(r.cotacoes().fonte() == Cambio.Fonte.PTAX ? "PTAX" : "cotação do BCE").append(" de ")
                    .append(r.cotacoes().data().format(DIA));
            if (r.porMoeda().stream().anyMatch(m -> m.emBrl() == null)) {
                sb.append(" (moeda sem cotação agora fica de fora)");
            }
        }
        sb.append("\n\n🏦 Nas contas: ").append(lista(r.porMoeda(), PorMoeda::contas));
        sb.append("\n📈 Investido: ").append(lista(r.porMoeda(), PorMoeda::investido));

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
        return sb.toString();
    }

    private static String lista(List<PorMoeda> moedas, Function<PorMoeda, BigDecimal> valor) {
        return moedas.stream().map(m -> MoneyFormat.format(valor.apply(m), m.moeda()))
                .collect(Collectors.joining(" · "));
    }

    private static String meses(double m) {
        DecimalFormat f = new DecimalFormat("0.#", DecimalFormatSymbols.getInstance(Locale.of("pt", "BR")));
        return f.format(m) + (m == 1.0 ? " mês" : " meses");
    }
}
