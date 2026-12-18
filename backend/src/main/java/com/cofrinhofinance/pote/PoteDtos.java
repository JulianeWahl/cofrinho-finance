package com.cofrinhofinance.pote;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;

import com.cofrinhofinance.common.Moeda;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class PoteDtos {

    private PoteDtos() {
    }

    /**
     * Criar ou editar um pote. No pote RESERVA, moeda e meta são ignoradas (real; a meta
     * vem do Patrimônio). O tipo só vale na criação.
     *
     * @param prazo mês do prazo ("2027-07"), opcional
     */
    public record PoteRequest(
            @NotBlank @Size(max = 60) String nome,
            @NotBlank @Size(max = 30) String icone,
            @Size(max = 20) String cor,
            Moeda moeda,
            @DecimalMin(value = "0", inclusive = false) @Digits(integer = 13, fraction = 2) BigDecimal meta,
            YearMonth prazo,
            Pote.Tipo tipo) {
    }

    /** Guardar (positivo) ou retirar (negativo). Sem data: hoje. */
    public record MovimentoRequest(
            @NotNull @Digits(integer = 13, fraction = 2) BigDecimal valor,
            @Size(max = 120) String descricao,
            LocalDate data) {
    }

    /** Como está o pote em relação à meta e ao prazo. */
    public enum Situacao {
        /** chegou na meta */
        COMPLETO,
        /** tem prazo: guarde {@code porMes} por mês */
        GUARDAR,
        /** o prazo já passou e ainda falta */
        ATRASADO,
        /** sem prazo: só o quanto falta */
        SEM_PRAZO,
        /** pote Reserva sem gasto médio ainda (sem meta) */
        SEM_META
    }

    /**
     * @param percentual quanto da meta já foi guardado (0 a 100+; null sem meta)
     * @param meses      meses até o prazo (null sem prazo)
     * @param porMes     quanto guardar por mês para chegar no prazo (só em GUARDAR)
     */
    public record PoteResponse(Long id, Pote.Tipo tipo, String nome, String icone, String cor, Moeda moeda,
            BigDecimal meta, BigDecimal guardado, Double percentual, BigDecimal falta, YearMonth prazo, Integer meses,
            BigDecimal porMes, Situacao situacao, Instant concluidoEm) {
    }

    public record MovimentoResponse(Long id, BigDecimal valor, PoteMovimento.Origem origem, String descricao,
            LocalDate data, Instant criadoEm) {

        static MovimentoResponse of(PoteMovimento m) {
            return new MovimentoResponse(m.getId(), m.getValor(), m.getOrigem(), m.getDescricao(), m.getData(),
                    m.getCriadoEm());
        }
    }

    /** O pote depois do movimento e se ele acabou de chegar na meta. */
    public record Movimentado(PoteResponse pote, MovimentoResponse movimento, boolean chegouNaMeta) {
    }

    /** Publicado quando um pote chega na meta (o bot avisa depois de gravar). */
    public record MetaAtingida(Long ownerId, Long poteId, String nome, Moeda moeda, BigDecimal meta,
            PoteMovimento.Origem origem) {
    }
}
