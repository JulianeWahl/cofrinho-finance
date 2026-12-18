package com.cofrinhofinance.recurring;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import com.cofrinhofinance.common.Moeda;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class SubscriptionDtos {

    private SubscriptionDtos() {
    }

    /**
     * @param periodicidade   padrão MENSAL
     * @param proximaCobranca data da próxima cobrança; o dia vira o "dia âncora"
     * @param ativo           padrão true
     */
    public record SubscriptionRequest(
            @NotNull Long accountId,
            @NotNull Long categoryId,
            @NotBlank @Size(max = 255) String descricao,
            @NotNull @DecimalMin(value = "0.01", message = "deve ser maior que zero")
            @Digits(integer = 13, fraction = 2, message = "deve ter no máximo 2 casas decimais") BigDecimal valor,
            Periodicidade periodicidade,
            @NotNull LocalDate proximaCobranca,
            Boolean ativo) {
    }

    /**
     * @param valorMensal     valor equivalente por mês (anual ÷ 12)
     * @param diasAteProxima  0 = hoje
     * @param pagamentos      cobranças já ligadas a esta assinatura
     * @param ignorada        marcada como "não é assinatura" (sempre inativa)
     */
    public record SubscriptionResponse(
            Long id,
            String descricao,
            BigDecimal valor,
            BigDecimal valorMensal,
            Moeda moeda,
            Long accountId,
            String accountNome,
            Long categoryId,
            String categoryNome,
            String categoryIcone,
            Periodicidade periodicidade,
            LocalDate proximaCobranca,
            long diasAteProxima,
            int pagamentos,
            LocalDate ultimoPagamento,
            BigDecimal totalPago,
            boolean detectada,
            boolean ativo,
            boolean ignorada) {
    }

    /** Resumo das assinaturas ativas numa moeda. */
    public record SubscriptionSummary(Moeda moeda, int ativas, BigDecimal gastoMensal, BigDecimal projecaoAnual,
                                      BigDecimal mediaPorServico) {
    }

    public record SubscriptionListResponse(List<SubscriptionSummary> resumos, List<SubscriptionResponse> itens) {
    }

    /**
     * Resultado da detecção automática.
     *
     * @param criadas    assinaturas novas encontradas nas cobranças repetidas
     * @param vinculadas cobranças ligadas a assinaturas (novas ou já existentes)
     */
    /**
     * {@code retiradas}: assinaturas que a própria busca tinha criado antes e que são contas fixas
     * (aluguel, condomínio…). Agora ficam em "Não são assinaturas", de onde dá para desfazer.
     */
    public record DetectResponse(List<SubscriptionResponse> criadas, int vinculadas, List<String> retiradas) {
    }
}
