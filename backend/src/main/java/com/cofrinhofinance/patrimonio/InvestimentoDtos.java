package com.cofrinhofinance.patrimonio;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import com.cofrinhofinance.common.Moeda;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class InvestimentoDtos {

    private InvestimentoDtos() {
    }

    /**
     * Investimento cadastrado à mão. Valor aplicado e data da aplicação são opcionais,
     * mas vêm juntos: com os dois dá para comparar com o CDI e o IPCA.
     */
    public record InvestimentoRequest(
            @NotBlank @Size(max = 120) String nome,
            @NotNull TipoInvestimento tipo,
            @NotNull Moeda moeda,
            @NotNull @DecimalMin("0") @Digits(integer = 13, fraction = 2) BigDecimal valor,
            @DecimalMin(value = "0", inclusive = false) @Digits(integer = 13, fraction = 2) BigDecimal valorAplicado,
            LocalDate dataAplicacao,
            LocalDate vencimento,
            @Size(max = 60) String taxa) {
    }

    /**
     * @param banco nome do banco, para os que vêm de uma conexão (null nos manuais)
     */
    public record InvestimentoResponse(Long id, Investimento.Origem origem, String nome, TipoInvestimento tipo,
            String tipoRotulo, Moeda moeda, BigDecimal valor, BigDecimal valorAplicado, LocalDate dataAplicacao,
            LocalDate vencimento, String taxa, boolean reserva, String banco, Instant atualizadoEm) {

        static InvestimentoResponse of(Investimento i, String banco) {
            return new InvestimentoResponse(i.getId(), i.getOrigem(), i.getNome(), i.getTipo(), i.getTipo().rotulo(),
                    i.getMoeda(), i.getValor(), i.getValorAplicado(), i.getDataAplicacao(), i.getVencimento(),
                    i.getTaxa(), i.isReserva(), banco, i.getAtualizadoEm());
        }
    }
}
