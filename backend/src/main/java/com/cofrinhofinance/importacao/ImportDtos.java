package com.cofrinhofinance.importacao;

import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.common.validacao.Valor;
import com.cofrinhofinance.common.validacao.DataDeLancamento;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import com.cofrinhofinance.account.TipoConta;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionResponse;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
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
    /** {@code chave}: a conta no banco (BANKID:ACCTID), que liga o arquivo a uma conta do cofrinho. */
    public record Arquivo(String banco, String conta, String chave, String moeda, boolean cartao, LocalDate inicio, LocalDate fim,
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
            /** sugestão: transferência entra fora dos gastos (senão o mesmo dinheiro conta duas vezes) */
            boolean oculta,
            /** texto inteiro do banco quando {@code descricao} foi cortada em 140 (não é exibido) */
            String descricaoOriginal,
            /** por que é transferência ("Pagamento da fatura", "Aplicação ou resgate", "Entre suas contas"), ou null */
            String transferencia,
            /** o outro lado da transferência, já no cofrinho em outra conta sua (liga os dois ao importar) */
            OutroLado outroLado,
            /** parcela de uma compra parcelada, lida da descrição ("PARC 03/10"), ou null */
            ParcelaPrevia parcela) {

        /** Sem transferência nem parcela (Open Finance, testes). */
        public ItemPrevia(String idExterno, LocalDate data, BigDecimal valor, Tipo tipo, String descricao,
                Long categoryId, String categoryNome, String categoryIcone, CategorySuggester.Motivo motivo,
                Status status, Parecido parecido, boolean oculta, String descricaoOriginal) {
            this(idExterno, data, valor, tipo, descricao, categoryId, categoryNome, categoryIcone, motivo, status,
                    parecido, oculta, descricaoOriginal, null, null, null);
        }
    }

    /** Lançamento de outra conta sua que é o outro lado da mesma transferência. */
    public record OutroLado(Long id, Long accountId, String accountNome, LocalDate data) {
    }

    /**
     * @param base      descrição sem o pedaço da parcela (nome do parcelamento)
     * @param dataCompra data da compra (parcela 1)
     * @param prevista  a parcela já estava prevista num parcelamento: recebe o lançamento do banco
     * @param valorPrevisto valor da parcela prevista (null quando não estava prevista)
     */
    public record ParcelaPrevia(int numero, int total, String base, LocalDate dataCompra, boolean prevista,
            BigDecimal valorPrevisto) {
    }

    public record Resumo(int novos, int jaImportados, int parecidos, BigDecimal entradas, BigDecimal saidas) {
    }

    /**
     * @param saldoCofrinho saldo da conta no cofrinho na data do saldo do banco,
     *                      já contando os lançamentos novos (para comparar com {@code arquivo.saldoBanco})
     */
    public record Previa(Long accountId, String accountNome, Moeda moeda, boolean cartao, Arquivo arquivo,
            List<String> avisos, BigDecimal saldoCofrinho, Resumo resumo, List<ItemPrevia> itens, NovaConta novaConta) {
    }

    /**
     * Conta que a importação cria sozinha, na moeda do arquivo (OFX sem conta escolhida).
     * O saldo inicial faz o saldo bater com o do banco na data do extrato.
     * Fatura de cartão: {@code tipo} CARTAO, com limite, fechamento e vencimento (a prévia sugere
     * os dias pelas datas da fatura; o limite você informa).
     */
    public record NovaConta(
            @NotBlank @Size(max = Limites.NOME, message = Limites.MSG_NOME) String nome,
            @NotNull Moeda moeda,
            @NotNull @Valor(sinal = Valor.Sinal.QUALQUER) BigDecimal saldoInicial,
            @Size(max = Limites.NOME, message = Limites.MSG_NOME) String instituicao,
            @Size(max = 80) String chaveOfx,
            TipoConta tipo,
            @Valor(sinal = Valor.Sinal.ZERO_OU_MAIS) BigDecimal limite,
            @Min(value = 1, message = Limites.MSG_DIA) @Max(value = 31, message = Limites.MSG_DIA) Short diaFechamento,
            @Min(value = 1, message = Limites.MSG_DIA) @Max(value = 31, message = Limites.MSG_DIA) Short diaVencimento) {

        /** Conta corrente. */
        public NovaConta(String nome, Moeda moeda, BigDecimal saldoInicial, String instituicao, String chaveOfx) {
            this(nome, moeda, saldoInicial, instituicao, chaveOfx, TipoConta.CORRENTE, null, null, null);
        }
    }

    public record ItemImportar(
            @NotBlank @Size(max = 120) String idExterno,
            @NotNull @DataDeLancamento LocalDate data,
            @NotNull @Valor BigDecimal valor,
            @NotNull Tipo tipo,
            @Size(max = Limites.DESCRICAO, message = Limites.MSG_DESCRICAO) String descricao,
            @NotNull Long categoryId,
            /** opcional: padrão false */
            Boolean oculta,
            /** opcional: o texto inteiro do banco, quando a descrição veio cortada */
            @Size(max = Limites.DESCRICAO_ORIGINAL) String descricaoOriginal,
            /** opcional: id do outro lado da transferência (da prévia), para ligar os dois */
            Long outroLadoId,
            /** opcional: parcela (da prévia) */
            @Valid ParcelaImportar parcela) {

        public ItemImportar(String idExterno, LocalDate data, BigDecimal valor, Tipo tipo, String descricao,
                Long categoryId, Boolean oculta, String descricaoOriginal) {
            this(idExterno, data, valor, tipo, descricao, categoryId, oculta, descricaoOriginal, null, null);
        }
    }

    public record ParcelaImportar(
            @NotNull @Min(1) @Max(Limites.PARCELAS_MAXIMAS) Integer numero,
            @NotNull @Min(Limites.PARCELAS_MINIMAS) @Max(Limites.PARCELAS_MAXIMAS) Integer total,
            @NotBlank @Size(max = Limites.DESCRICAO_ORIGINAL) String base,
            @NotNull @DataDeLancamento LocalDate dataCompra) {
    }

    /** {@code accountId} de uma conta que já existe, ou {@code novaConta} para criar na hora. */
    public record ConfirmarRequest(
            Long accountId,
            @NotEmpty @Size(max = OfxParser.MAX_TRANSACOES) List<@Valid ItemImportar> itens,
            @Valid NovaConta novaConta,
            /** conta existente escolhida para um OFX: liga a ela a conta do banco do arquivo */
            @Size(max = 80) String chaveOfx,
            /** opcional: saldo do banco no arquivo, para comparar depois de importar */
            @Valor(sinal = Valor.Sinal.QUALQUER) BigDecimal saldoBanco,
            LocalDate saldoEm) {

        public ConfirmarRequest(Long accountId, List<ItemImportar> itens) {
            this(accountId, itens, null, null, null, null);
        }

        public ConfirmarRequest(Long accountId, List<ItemImportar> itens, NovaConta novaConta, String chaveOfx) {
            this(accountId, itens, novaConta, chaveOfx, null, null);
        }
    }

    /**
     * @param saldoCofrinho saldo da conta no cofrinho em {@code saldoEm}, já com o que entrou (null sem saldo do banco)
     * @param assinaturas   possíveis assinaturas encontradas depois de importar (para você confirmar)
     */
    public record Resultado(int importadas, int jaExistiam, int assinaturasLigadas, Long accountId, String accountNome,
            Moeda moeda, boolean cartao, int transferencias, int parcelamentos, BigDecimal saldoBanco, LocalDate saldoEm,
            BigDecimal saldoCofrinho, List<SubscriptionResponse> assinaturas) {

        public Resultado(int importadas, int jaExistiam, int assinaturasLigadas) {
            this(importadas, jaExistiam, assinaturasLigadas, null, null, null, false, 0, 0, null, null, null, List.of());
        }
    }

    /** "Ajustar saldo": faz o saldo do cofrinho em {@code data} ficar igual ao do banco. */
    public record AjusteSaldoRequest(
            @NotNull Long accountId,
            @NotNull @Valor(sinal = Valor.Sinal.QUALQUER) BigDecimal saldoBanco,
            @NotNull @DataDeLancamento LocalDate data) {
    }

    /** @param ajuste valor lançado (positivo = entrou), {@code saldo} = saldo na data depois do ajuste */
    public record AjusteSaldo(BigDecimal ajuste, BigDecimal saldo) {
    }
}
