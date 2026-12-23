package com.cofrinhofinance.importacao;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;

import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.importacao.LeitorDescricao.Transferencia;

class LeitorDescricaoTest {

    @Test
    void essenciaTiraPrefixoDataEHoraDoBanco() {
        assertThat(LeitorDescricao.essencia("PIX - ENVIADO - 06/10 10:22 Ana Demo")).isEqualTo("ana demo");
        assertThat(LeitorDescricao.essencia("PIX - ENVIADO · 12/11 10:00 Ana Demo")).isEqualTo("ana demo");
        assertThat(LeitorDescricao.essencia("COMPRA COM CARTAO - 03/10 12:30 IFOOD DEMO")).isEqualTo("ifood demo");
        assertThat(LeitorDescricao.essencia("Pix recebido Carla Demo")).isEqualTo("carla demo");
        assertThat(LeitorDescricao.essencia("UBER *TRIP")).isEqualTo("uber *trip");
        // só o prefixo, sem nada depois: fica como está
        assertThat(LeitorDescricao.essencia("PIX ENVIADO")).isEqualTo("pix enviado");
    }

    @Test
    void chaveDaCategoriaNaoJuntaTodosOsPix() {
        assertThat(CategorySuggester.chave("PIX - ENVIADO - 06/10 10:22 Ana Demo")).isEqualTo("ana demo");
        assertThat(CategorySuggester.chave("PIX - ENVIADO - 07/10 11:00 Bruno Demo")).isEqualTo("bruno demo");
    }

    @Test
    void transferenciasPelaDescricao() {
        assertThat(LeitorDescricao.transferencia("PAGTO CARTAO CREDITO - CARTAO DEMO VISA", "OTHER", false, Tipo.DESPESA))
                .isEqualTo(Transferencia.PAGAMENTO_FATURA);
        assertThat(LeitorDescricao.transferencia("Pagamento de fatura", null, false, Tipo.DESPESA))
                .isEqualTo(Transferencia.PAGAMENTO_FATURA);
        assertThat(LeitorDescricao.transferencia("BB Rende Facil - Aplicacao", "OTHER", false, Tipo.DESPESA))
                .isEqualTo(Transferencia.INVESTIMENTO);
        assertThat(LeitorDescricao.transferencia("Resgate poupanca", "OTHER", false, Tipo.RECEITA))
                .isEqualTo(Transferencia.INVESTIMENTO);
        // no cartão: pagamento recebido é transferência, estorno não
        assertThat(LeitorDescricao.transferencia("PGTO DEBITO CONTA 1234 000", "CREDIT", true, Tipo.RECEITA))
                .isEqualTo(Transferencia.PAGAMENTO_FATURA);
        assertThat(LeitorDescricao.transferencia("PGTO. CASH AG. 1234", "CREDIT", true, Tipo.RECEITA))
                .isEqualTo(Transferencia.PAGAMENTO_FATURA);
        assertThat(LeitorDescricao.transferencia("ESTORNO LOJA DEMO", "CREDIT", true, Tipo.RECEITA)).isNull();
        // gastos comuns e Pix para outras pessoas não
        assertThat(LeitorDescricao.transferencia("COMPRA COM CARTAO - 03/10 12:30 CARTAO DE TODOS", "OTHER", false,
                Tipo.DESPESA)).isNull();
        assertThat(LeitorDescricao.transferencia("PIX - ENVIADO - 06/10 10:22 Ana Demo", "OTHER", false, Tipo.DESPESA))
                .isNull();
        assertThat(LeitorDescricao.transferencia("Rendimento poupanca", null, false, Tipo.RECEITA)).isNull();
    }

    @Test
    void parcelasNosTresFormatos() {
        assertThat(LeitorDescricao.parcela("LOJA DEMO PARC 03/10 CIDADE BR", true))
                .isEqualTo(new LeitorDescricao.Parcela(3, 10, "LOJA DEMO CIDADE BR"));
        assertThat(LeitorDescricao.parcela("LOJA DEMO * PARC 3/10", false))
                .isEqualTo(new LeitorDescricao.Parcela(3, 10, "LOJA DEMO"));
        assertThat(LeitorDescricao.parcela("LOJA DEMO PARCELA 03 DE 10", false))
                .isEqualTo(new LeitorDescricao.Parcela(3, 10, "LOJA DEMO"));
        assertThat(LeitorDescricao.parcela("LOJA DEMO 03 DE 10", true))
                .isEqualTo(new LeitorDescricao.Parcela(3, 10, "LOJA DEMO"));
        assertThat(LeitorDescricao.parcela("LOJA DEMO 3/10", true))
                .isEqualTo(new LeitorDescricao.Parcela(3, 10, "LOJA DEMO"));
    }

    @Test
    void dataDoPixNaoEParcela() {
        assertThat(LeitorDescricao.parcela("PIX - ENVIADO - 05/11 10:22 Ana Demo", false)).isNull();
        assertThat(LeitorDescricao.parcela("PIX - ENVIADO - 05/11 10:22 Ana Demo", true)).isNull();
        assertThat(LeitorDescricao.parcela("COMPRA 05/11/2026 LOJA", true)).isNull();
        assertThat(LeitorDescricao.parcela("LOJA 11/03", true)).isNull();   // 11 > 3: não é parcela
    }

    @Test
    void dataDaCompraDaParcela() {
        LocalDate fim = LocalDate.of(2026, 12, 12);
        // Banco do Brasil: toda parcela vem com a data da compra
        assertThat(ImportService.dataDaCompra(LocalDate.of(2026, 10, 18), 2, fim)).isEqualTo(LocalDate.of(2026, 10, 18));
        // outros bancos: a data é a da cobrança, a compra foi antes
        assertThat(ImportService.dataDaCompra(LocalDate.of(2026, 12, 5), 3, fim)).isEqualTo(LocalDate.of(2026, 10, 5));
    }

    @Test
    void nomeDoCartaoPeloArquivo() {
        assertThat(ImportService.nomeDoCartao("CARTAO_DEMO_VISA-Nov_26.ofx")).isEqualTo("Cartao Demo Visa");
        assertThat(ImportService.nomeDoCartao("extrato (2).ofx")).isNull();
        assertThat(ImportService.nomeDoCartao("fatura.ofx")).isNull();
        assertThat(ImportService.nomeDoCartao(null)).isNull();
    }

    @Test
    void pixOuTedParaOProprioTitular() {
        String titular = "Ana Demo Silva";
        assertThat(LeitorDescricao.paraOProprioTitular("PIX - ENVIADO - 07/11 14:00 ANA DEMO SILV", titular)).isTrue();
        assertThat(LeitorDescricao.paraOProprioTitular("TED RECEBIDA - ANA DEMO SILVA", titular)).isTrue();
        assertThat(LeitorDescricao.paraOProprioTitular("Pix recebido - Ana Silva", titular)).isTrue();
        // outra pessoa, ou só o primeiro nome: na dúvida, não
        assertThat(LeitorDescricao.paraOProprioTitular("PIX - ENVIADO - 05/11 10:00 Bruno Demo", titular)).isFalse();
        assertThat(LeitorDescricao.paraOProprioTitular("PIX - ENVIADO - 09/11 18:00 Ana Pereira", titular)).isFalse();
        assertThat(LeitorDescricao.paraOProprioTitular("PIX - ENVIADO - 09/11 18:00 Ana", titular)).isFalse();
        assertThat(LeitorDescricao.paraOProprioTitular("PIX - ENVIADO - 09/11 18:00 Ana de Souza", titular)).isFalse();
        // compra no débito com o nome não é transferência; titular com um nome só nunca casa
        assertThat(LeitorDescricao.paraOProprioTitular("COMPRA COM CARTAO - ANA DEMO SILVA", titular)).isFalse();
        assertThat(LeitorDescricao.paraOProprioTitular("PIX - ENVIADO - Ana", "Ana")).isFalse();
        assertThat(LeitorDescricao.paraOProprioTitular(null, titular)).isFalse();
    }
}
