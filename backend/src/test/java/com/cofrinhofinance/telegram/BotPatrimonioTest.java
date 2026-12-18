package com.cofrinhofinance.telegram;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.patrimonio.Indices.Cotacao;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.ContaResumo;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.PorTipo;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Reserva;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Resumo;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Vencimento;
import com.cofrinhofinance.patrimonio.TipoInvestimento;

class BotPatrimonioTest {

    private static BigDecimal v(String s) {
        return new BigDecimal(s);
    }

    @Test
    void totalReaisEurosReservaEVencimento() {
        Resumo r = new Resumo(v("72000.00"), v("54000.00"), v("3000.00"), v("18000.00"),
                new Cotacao(v("6.1252"), LocalDate.of(2026, 12, 17)), v("4000.00"), v("1000.00"), v("50000.00"),
                v("2000.00"), v("1250.50"),
                List.of(new ContaResumo(1L, "Corrente", Moeda.BRL, v("4000.00"), true)),
                List.of(new PorTipo(TipoInvestimento.RENDA_FIXA, "Renda fixa", Moeda.BRL, v("50000.00"), v("50000.00"), 1)),
                new Reserva(v("54000.00"), v("3000.00"), 6, 18.0, 6, 2),
                List.of(new Vencimento(9L, "CDB Banco Exemplo", LocalDate.of(2027, 3, 15), 87, Moeda.BRL, v("12000.00"))));

        assertThat(BotPatrimonio.texto(r)).isEqualTo("""
                💰 Patrimônio: R$ 72.000,00 (+R$ 1.250,50 no mês)
                • Em reais: R$ 54.000,00 (75%)
                • Em euros: € 3.000,00 = R$ 18.000,00 (25%)

                🏦 Nas contas: R$ 4.000,00 + € 1.000,00
                📈 Investido: R$ 50.000,00 + € 2.000,00

                🛟 Reserva: cobre 18 meses de gastos (meta: 6 meses) ✅
                📅 Próximo vencimento: CDB Banco Exemplo, 15/03/2027 (R$ 12.000,00)

                Euro a R$ 6,13 (PTAX de 17/12)""");
    }

    @Test
    void semReservaMarcadaESoEmReais() {
        Resumo r = new Resumo(v("1000.00"), v("1000.00"), v("0.00"), v("0.00"), null, v("1000.00"), v("0.00"),
                v("0.00"), v("0.00"), null,
                List.of(new ContaResumo(1L, "Corrente", Moeda.BRL, v("1000.00"), false)), List.of(),
                new Reserva(v("0"), null, 0, null, 6, 0), List.of());
        assertThat(BotPatrimonio.texto(r)).isEqualTo("""
                💰 Patrimônio: R$ 1.000,00

                🏦 Nas contas: R$ 1.000,00
                📈 Investido: R$ 0,00

                🛟 Reserva: escolha no app o que conta como reserva de emergência.""");
    }

    @Test
    void vazio() {
        Resumo r = new Resumo(v("0"), v("0"), v("0"), v("0"), null, v("0"), v("0"), v("0"), v("0"), null,
                List.of(), List.of(), new Reserva(v("0"), null, 0, null, 6, 0), List.of());
        assertThat(BotPatrimonio.texto(r)).contains("ainda não tem contas nem investimentos");
    }
}
