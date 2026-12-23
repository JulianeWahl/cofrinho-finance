package com.cofrinhofinance.recurring;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.cofrinhofinance.recurring.SubscriptionDetector.Candidate;
import com.cofrinhofinance.recurring.SubscriptionDetector.Found;

class SubscriptionDetectorTest {

    private static final LocalDate HOJE = LocalDate.of(2026, 4, 20);
    private long seq = 1;

    private Candidate c(String desc, String valor, LocalDate data) {
        return new Candidate(seq++, 1L, 7L, desc, new BigDecimal(valor), data);
    }

    @Test
    void cobrancaMensalVirAssinatura() {
        List<Candidate> l = List.of(
                c("NETFLIX.COM 01/26", "55.90", LocalDate.of(2026, 1, 15)),
                c("Netflix.com 02/26", "55.90", LocalDate.of(2026, 2, 15)),
                c("NETFLIX.COM 03/26", "55.90", LocalDate.of(2026, 3, 16)),
                c("netflix.com", "59.90", LocalDate.of(2026, 4, 15)));
        List<Found> f = SubscriptionDetector.detect(l, HOJE);
        assertThat(f).hasSize(1);
        assertThat(f.getFirst().valor()).isEqualByComparingTo("59.90");
        assertThat(f.getFirst().cobrancas()).hasSize(4);
        assertThat(f.getFirst().ultimaCobranca()).isEqualTo(LocalDate.of(2026, 4, 15));
    }

    @Test
    void aluguelECondominioSeRepetemMasNaoSaoAssinatura() {
        List<Candidate> l = new ArrayList<>();
        for (int m = 1; m <= 4; m++) {
            l.add(c("Aluguel", "1800.00", LocalDate.of(2026, m, 5)));
            l.add(c("CONDOMÍNIO ED. FLORES", "650.00", LocalDate.of(2026, m, 10)));
            l.add(c("Spotify", "21.90", LocalDate.of(2026, m, 12)));
        }
        assertThat(SubscriptionDetector.detect(l, HOJE)).extracting(Found::descricao).containsExactly("Spotify");
        assertThat(SubscriptionDetector.contaFixa("ALUGUEL DEZEMBRO")).isTrue();
        assertThat(SubscriptionDetector.contaFixa("Aluguel de filme Prime")).isTrue();   // na dúvida, fica de fora
        assertThat(SubscriptionDetector.contaFixa("Netflix")).isFalse();
    }

    @Test
    void gastoFrequenteNaoEhAssinatura() {
        List<Candidate> l = new ArrayList<>();
        for (int m = 1; m <= 4; m++) {
            l.add(c("Uber", "20", LocalDate.of(2026, m, 3)));
            l.add(c("Uber", "25", LocalDate.of(2026, m, 18)));
        }
        assertThat(SubscriptionDetector.detect(l, HOJE)).isEmpty();
    }

    @Test
    void poucosMesesValorVariandoOuParadaNaoContam() {
        List<Candidate> poucos = List.of(
                c("Clube do Livro Demo", "21.90", LocalDate.of(2026, 3, 10)),
                c("Clube do Livro Demo", "21.90", LocalDate.of(2026, 4, 10)));
        assertThat(SubscriptionDetector.detect(poucos, HOJE)).isEmpty();
        // serviço conhecido (Spotify, Netflix...): 2 cobranças mensais já bastam
        List<Candidate> conhecido = List.of(
                c("Spotify", "21.90", LocalDate.of(2026, 3, 10)),
                c("Spotify", "21.90", LocalDate.of(2026, 4, 10)));
        assertThat(SubscriptionDetector.detect(conhecido, HOJE)).hasSize(1);

        List<Candidate> variando = List.of(
                c("Posto", "100", LocalDate.of(2026, 1, 10)),
                c("Posto", "250", LocalDate.of(2026, 2, 10)),
                c("Posto", "120", LocalDate.of(2026, 3, 10)),
                c("Posto", "180", LocalDate.of(2026, 4, 10)));
        assertThat(SubscriptionDetector.detect(variando, HOJE)).isEmpty();

        List<Candidate> parada = List.of(
                c("Academia", "99", LocalDate.of(2025, 10, 5)),
                c("Academia", "99", LocalDate.of(2025, 11, 5)),
                c("Academia", "99", LocalDate.of(2025, 12, 5)));
        assertThat(SubscriptionDetector.detect(parada, HOJE)).isEmpty();
    }

    @Test
    void comparacoesDeDescricaoEValor() {
        assertThat(SubscriptionDetector.mesmaDescricao("Netflix", "NETFLIX.COM 04/26")).isTrue();
        assertThat(SubscriptionDetector.mesmaDescricao("Netflix", "Spotify")).isFalse();
        assertThat(SubscriptionDetector.valorCompativel(new BigDecimal("55.90"), new BigDecimal("59.90"))).isTrue();
        assertThat(SubscriptionDetector.valorCompativel(new BigDecimal("55.90"), new BigDecimal("80"))).isFalse();
    }
}
