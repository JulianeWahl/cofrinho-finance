package com.cofrinhofinance.importacao;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class ImportDtos {

    private ImportDtos() {
    }

    public enum Status {
        /** Ainda não está no cofrinho. */
        NOVO,
        /** Já foi importado antes (mesmo identificador do banco). */
        JA_IMPORTADO,
        /** Parece um lançamento que você já registrou à mão ou pelo bot (mesmo valor, data próxima). */
        PARECIDO
    }

    /** O que veio no arquivo, além dos lançamentos. */
    public record Arquivo(String banco, String conta, String moeda, boolean cartao, LocalDate inicio, LocalDate fim,
            BigDecimal saldoBanco, LocalDate saldoEm) {
    }

    public record Parecido(Long id, String descricao, LocalDate data, String origem) {
    }

    public record ItemPrevia(
            String idExterno,
            LocalDate data,
            BigDecimal valor,
            Tipo tipo,
            String descricao,
            Long categoryId,
            String categoryNome,
            String categoryIcone,
            CategorySuggester.Motivo motivo,
            Status status,
            Parecido parecido,
            /** sugestão: pagamento de fatura entra oculto (senão conta duas vezes) */
            boolean oculta) {
    }

    public record Resumo(int novos, int jaImportados, int parecidos, BigDecimal entradas, BigDecimal saidas) {
    }

    /**
     * @param saldoCofrinho saldo da conta no cofrinho na data do saldo do banco,
     *                      já contando os lançamentos novos (para comparar com {@code arquivo.saldoBanco})
     */
    public record Previa(Long accountId, String accountNome, Moeda moeda, boolean cartao, Arquivo arquivo,
            List<String> avisos, BigDecimal saldoCofrinho, Resumo resumo, List<ItemPrevia> itens) {
    }

    public record ItemImportar(
            @NotBlank @Size(max = 120) String idExterno,
            @NotNull LocalDate data,
            @NotNull @DecimalMin(value = "0.01", message = "deve ser maior que zero")
            @Digits(integer = 13, fraction = 2, message = "deve ter no máximo 2 casas decimais") BigDecimal valor,
            @NotNull Tipo tipo,
            @Size(max = 255) String descricao,
            @NotNull Long categoryId,
            /** opcional: padrão false */
            Boolean oculta) {
    }

    public record ConfirmarRequest(
            @NotNull Long accountId,
            @NotEmpty @Size(max = OfxParser.MAX_TRANSACOES) List<@Valid ItemImportar> itens) {
    }

    public record Resultado(int importadas, int jaExistiam, int assinaturasLigadas) {
    }
}
