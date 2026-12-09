package com.cofrinhofinance.importacao;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.importacao.CategorySuggester.Cat;
import com.cofrinhofinance.importacao.CategorySuggester.Historico;
import com.cofrinhofinance.importacao.CategorySuggester.Motivo;

class CategorySuggesterTest {

    private static final List<Cat> CATS = List.of(
            new Cat(1L, "Mercado", Tipo.DESPESA),
            new Cat(2L, "Restaurante", Tipo.DESPESA),
            new Cat(3L, "Transporte", Tipo.DESPESA),
            new Cat(4L, "Assinaturas", Tipo.DESPESA),
            new Cat(5L, "Outros", Tipo.DESPESA),
            new Cat(6L, "Salário", Tipo.RECEITA),
            new Cat(7L, "Outros", Tipo.RECEITA),
            new Cat(8L, "Saúde", Tipo.DESPESA),
            new Cat(9L, "Lazer", Tipo.DESPESA));

    @Test
    void palavrasChave() {
        CategorySuggester s = new CategorySuggester(CATS, List.of());
        assertThat(s.sugerir("IFOOD *RESTAURANTE 123", Tipo.DESPESA).categoria().id()).isEqualTo(2L);
        assertThat(s.sugerir("UBER *TRIP HELP.UBER.COM", Tipo.DESPESA).categoria().id()).isEqualTo(3L);
        assertThat(s.sugerir("Netflix.com", Tipo.DESPESA).categoria().id()).isEqualTo(4L);
        assertThat(s.sugerir("DROGASIL 1234", Tipo.DESPESA).categoria().id()).isEqualTo(8L);
        assertThat(s.sugerir("Carrefour Pinheiros", Tipo.DESPESA).motivo()).isEqualTo(Motivo.PALAVRA_CHAVE);
        assertThat(s.sugerir("SALARIO EMPRESA XYZ", Tipo.RECEITA).categoria().id()).isEqualTo(6L);
    }

    @Test
    void palavraInteiraEvitaFalsoPositivo() {
        CategorySuggester s = new CategorySuggester(CATS, List.of());
        // "show" é Lazer, mas "showroom" não
        assertThat(s.sugerir("SHOWROOM MOVEIS", Tipo.DESPESA).motivo()).isEqualTo(Motivo.PADRAO);
        assertThat(s.sugerir("Ingresso show", Tipo.DESPESA).categoria().id()).isEqualTo(9L);
    }

    @Test
    void semPistaVaiParaOutrosDoTipo() {
        CategorySuggester s = new CategorySuggester(CATS, List.of());
        assertThat(s.sugerir("PIX ENVIADO FULANO", Tipo.DESPESA).categoria().id()).isEqualTo(5L);
        assertThat(s.sugerir("PIX RECEBIDO FULANO", Tipo.RECEITA).categoria().id()).isEqualTo(7L);
    }

    @Test
    void historicoGanhaDasPalavrasChaveEIgnoraNumeros() {
        // você já classificou "Uber" como Lazer (exemplo exagerado): o histórico manda
        List<Historico> h = List.of(
                new Historico("UBER *TRIP 1111", 9L, Tipo.DESPESA),
                new Historico("UBER *TRIP 2222", 9L, Tipo.DESPESA),
                new Historico("UBER *TRIP 3333", 3L, Tipo.DESPESA));
        CategorySuggester s = new CategorySuggester(CATS, h);
        CategorySuggester.Sugestao r = s.sugerir("UBER *TRIP 9999", Tipo.DESPESA);
        assertThat(r.categoria().id()).isEqualTo(9L);
        assertThat(r.motivo()).isEqualTo(Motivo.HISTORICO);
        // mesmo texto, outro tipo: não usa o histórico de despesa
        assertThat(s.sugerir("UBER *TRIP 9999", Tipo.RECEITA).motivo()).isEqualTo(Motivo.PADRAO);
    }

    @Test
    void chaveDaDescricao() {
        assertThat(CategorySuggester.chave("UBER *TRIP 1234 SAO PAULO")).isEqualTo("uber trip sao");
        assertThat(CategorySuggester.chave("Padaria São João")).isEqualTo("padaria sao joao");
        assertThat(CategorySuggester.chave("123 456")).isEmpty();
    }
}
