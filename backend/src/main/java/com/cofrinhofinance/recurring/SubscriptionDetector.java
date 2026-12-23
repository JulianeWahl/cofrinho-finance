package com.cofrinhofinance.recurring;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import com.cofrinhofinance.common.Texto;

/**
 * Encontra cobranças mensais recorrentes num histórico de despesas.
 *
 * Um grupo (mesma conta + mesma "chave" de descrição) vira assinatura quando:
 * <ul>
 *   <li>aparece em pelo menos {@value #MIN_MESES} meses (2 para serviços conhecidos, como
 *       Netflix e Spotify), no máximo uma vez por mês
 *       (gastos frequentes como Uber ou mercado ficam de fora);</li>
 *   <li>o intervalo entre cobranças seguidas fica entre 25 e 35 dias;</li>
 *   <li>todos os valores ficam a ±15% da mediana (reajustes pequenos passam);</li>
 *   <li>a última cobrança foi há no máximo 45 dias (ainda está ativa);</li>
 *   <li>a descrição não é de conta fixa da casa ou dívida (aluguel, condomínio,
 *       financiamento…): isso se repete todo mês, mas não é assinatura.</li>
 * </ul>
 */
final class SubscriptionDetector {

    static final int MIN_MESES = 3;
    /** Palavras (já normalizadas) de cobranças mensais que não são assinatura. */
    private static final java.util.Set<String> NAO_E_ASSINATURA = java.util.Set.of(
            "aluguel", "condominio", "iptu", "ipva", "financiamento", "emprestimo", "prestacao", "consorcio",
            "mensalidade escolar", "escola", "faculdade", "pensao");
    private static final BigDecimal TOLERANCIA = new BigDecimal("0.15");
    /** Serviços que quase sempre são assinatura: bastam 2 cobranças mensais. */
    private static final java.util.Set<String> CONHECIDAS = java.util.Set.of(
            "netflix", "spotify", "google", "youtube", "apple", "icloud", "itunes", "amazon", "prime", "primevideo",
            "disney", "hbo", "hbomax", "max", "deezer", "globoplay", "paramount", "crunchyroll", "openai", "chatgpt",
            "audible", "kindle", "tidal", "telecine", "premiere", "microsoft", "adobe", "canva", "duolingo");

    private SubscriptionDetector() {
    }

    /** Uma despesa candidata. */
    record Candidate(Long transactionId, Long accountId, Long categoryId, String descricao, BigDecimal valor,
                     LocalDate data) {
    }

    /** Assinatura encontrada: dados da cobrança mais recente + todas as cobranças do grupo. */
    record Found(Long accountId, Long categoryId, String chave, String descricao, BigDecimal valor,
                 LocalDate ultimaCobranca, List<Candidate> cobrancas) {
    }

    static List<Found> detect(List<Candidate> candidates, LocalDate hoje) {
        Map<String, List<Candidate>> grupos = candidates.stream()
                .filter(c -> Texto.chave(c.descricao()).length() >= 3 && !contaFixa(c.descricao()))
                .collect(Collectors.groupingBy(c -> c.accountId() + "|" + Texto.chave(c.descricao()),
                        LinkedHashMap::new, Collectors.toList()));
        List<Found> out = new ArrayList<>();
        for (List<Candidate> g : grupos.values()) {
            List<Candidate> s = g.stream().sorted(Comparator.comparing(Candidate::data)).toList();
            if (ehMensal(s, hoje)) {
                Candidate last = s.getLast();
                out.add(new Found(last.accountId(), last.categoryId(), Texto.chave(last.descricao()),
                        last.descricao().strip(), last.valor(), last.data(), s));
            }
        }
        return out;
    }

    /** "ALUGUEL DEZEMBRO", "Cond. Ed. Flores - condominio"…: conta fixa, não assinatura. */
    /** Aluguel, condomínio, escola…: cobranças que se repetem todo mês, mas não são serviços. */
    public static boolean contaFixa(String descricao) {
        String chave = " " + Texto.chave(descricao) + " ";
        return NAO_E_ASSINATURA.stream().anyMatch(p -> chave.contains(" " + p + " "));
    }

    /** Netflix, Spotify, Google, Apple, Amazon...: pela descrição. */
    static boolean conhecida(String descricao) {
        String chave = " " + Texto.chave(descricao) + " ";
        return CONHECIDAS.stream().anyMatch(p -> chave.contains(" " + p + " "));
    }

    private static boolean ehMensal(List<Candidate> s, LocalDate hoje) {
        if (s.size() < (conhecida(s.getLast().descricao()) ? 2 : MIN_MESES)) {
            return false;
        }
        long meses = s.stream().map(c -> YearMonth.from(c.data())).distinct().count();
        if (meses != s.size()) {
            return false;   // mais de uma vez no mesmo mês
        }
        for (int i = 1; i < s.size(); i++) {
            long gap = ChronoUnit.DAYS.between(s.get(i - 1).data(), s.get(i).data());
            if (gap < 25 || gap > 35) {
                return false;
            }
        }
        if (ChronoUnit.DAYS.between(s.getLast().data(), hoje) > 45) {
            return false;
        }
        BigDecimal mediana = mediana(s.stream().map(Candidate::valor).toList());
        BigDecimal margem = mediana.multiply(TOLERANCIA);
        return s.stream().allMatch(c -> c.valor().subtract(mediana).abs().compareTo(margem) <= 0);
    }

    private static BigDecimal mediana(List<BigDecimal> valores) {
        List<BigDecimal> v = valores.stream().sorted().toList();
        int n = v.size();
        return n % 2 == 1 ? v.get(n / 2)
                : v.get(n / 2 - 1).add(v.get(n / 2)).divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);
    }

    /**
     * A descrição de uma cobrança corresponde à de uma assinatura? Mesma chave,
     * ou uma começa com a outra ("netflix" × "netflix com br").
     */
    static boolean mesmaDescricao(String descricaoAssinatura, String descricaoCobranca) {
        String a = Texto.chave(descricaoAssinatura);
        String b = Texto.chave(descricaoCobranca);
        if (a.length() < 3 || b.length() < 3) {
            return false;
        }
        return a.equals(b) || b.startsWith(a + " ") || a.startsWith(b + " ");
    }

    /** Valor dentro da tolerância do valor da assinatura. */
    static boolean valorCompativel(BigDecimal valorAssinatura, BigDecimal valorCobranca) {
        return valorCobranca.subtract(valorAssinatura).abs()
                .compareTo(valorAssinatura.multiply(TOLERANCIA)) <= 0;
    }
}
