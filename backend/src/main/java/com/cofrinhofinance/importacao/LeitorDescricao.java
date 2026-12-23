package com.cofrinhofinance.importacao;

import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import com.cofrinhofinance.common.Texto;
import com.cofrinhofinance.common.Tipo;

/**
 * Lê a descrição que o banco manda e separa o que importa.
 * <ul>
 * <li>{@link #essencia}: tira o prefixo genérico do banco ("PIX - ENVIADO - 05/11 10:22",
 * "COMPRA COM CARTAO - ...") e fica com quem recebeu ou onde foi a compra.</li>
 * <li>{@link #transferencia}: pagamento de fatura, aplicação e resgate não são gasto nem receita.</li>
 * <li>{@link #paraOProprioTitular}: Pix ou TED para o próprio nome também não. Para outra pessoa, é gasto.</li>
 * <li>{@link #parcela}: "PARC 03/10", "PARCELA 3 DE 10", "3/10" (este só em cartão).</li>
 * </ul>
 * Puro: sem banco de dados.
 */
public final class LeitorDescricao {

    private LeitorDescricao() {
    }

    /**
     * Prefixos que o banco põe em toda linha e não dizem nada sobre o gasto. Em texto normalizado
     * (sem acento, minúsculo). Depois do prefixo, data e hora ("05/11 10:22") também saem.
     */
    private static final List<Pattern> PREFIXOS = List.of(
            Pattern.compile("^pix\\s*-?\\s*(enviado|recebido|emitido|agendado)?\\s*-?\\s*"),
            Pattern.compile("^(compra|compras) (com|no) (cartao|debito)( de debito)?\\s*-?\\s*"),
            Pattern.compile("^compra (no )?debito\\s*-?\\s*"),
            Pattern.compile("^(transferencia|transf)( enviada| recebida| pix)?\\s*-?\\s*"),
            Pattern.compile("^(ted|doc)( enviada| recebida| eletronico| eletronica)?\\s*-?\\s*"),
            Pattern.compile("^(pagamento|pagto|pgto) (de )?(boleto|conta|titulo)\\s*-?\\s*"),
            Pattern.compile("^(debito|credito) (automatico|em conta)\\s*-?\\s*"));
    private static final Pattern DATA_HORA =
            Pattern.compile("^[\\s·-]*(\\d{1,2}/\\d{1,2}(/\\d{2,4})?)?\\s*(\\d{1,2}:\\d{2})?\\s*[-·]?\\s*");

    /** Sem acento, minúsculo, sem o prefixo do banco nem a data e hora que vêm logo depois. */
    public static String essencia(String descricao) {
        if (descricao == null) {
            return "";
        }
        String s = Texto.normalize(descricao);
        for (Pattern p : PREFIXOS) {
            Matcher m = p.matcher(s);
            if (m.find() && m.end() > 0) {
                String resto = DATA_HORA.matcher(s.substring(m.end())).replaceFirst("").strip();
                if (!resto.isEmpty()) {
                    return resto;
                }
            }
        }
        return s;
    }

    /** Por que um lançamento é transferência (dinheiro trocando de lugar entre contas suas). */
    public enum Transferencia {
        PAGAMENTO_FATURA("Pagamento da fatura"),
        INVESTIMENTO("Aplicação ou resgate"),
        ENTRE_CONTAS("Entre suas contas");

        public final String texto;

        Transferencia(String texto) {
            this.texto = texto;
        }
    }

    /** Pagamento de fatura visto da conta corrente: "PAGTO CARTAO CREDITO", "Pagamento de fatura". */
    private static final Pattern FATURA_NA_CONTA = Pattern.compile(
            "\\b(pagamento|pagto|pgto|pag)\\b.*\\b(fatura|cartao|cartao de credito|credito|ourocard)\\b"
                    + "|\\bfatura\\b.*\\b(paga|pagamento|pagto|pgto)\\b|\\bdebito (automatico )?(da )?fatura\\b");
    /** Pagamento recebido visto do cartão: "PAGAMENTO EFETUADO", "PGTO DEBITO CONTA", "Pagamento recebido". */
    private static final Pattern PAGAMENTO_NO_CARTAO = Pattern.compile(
            "\\b(pagamento|pagto|pgto|pag)\\b|\\bdebito (em )?conta\\b|\\bpagamento recebido\\b");
    /** Aplicação e resgate: poupança, "BB Rende Fácil", CDB, fundos. */
    private static final Pattern INVESTIMENTO = Pattern.compile(
            "\\b(aplicacao|aplic|resgate|resg|poupanca|rende facil|bb rende|cdb|lci|lca|tesouro direto|bb rf|"
                    + "fundo de investimento|invest facil|cofrinho|caixinha)\\b");

    /**
     * Transferência pela descrição e pelo tipo do banco, ou null. Gasto e receita comuns
     * (inclusive Pix para outras pessoas) devolvem null: Pix entre contas suas só é reconhecido
     * achando o outro lado, com o mesmo valor, numa conta sua.
     */
    public static Transferencia transferencia(String descricao, String tipoBanco, boolean cartao, Tipo tipo) {
        String s = Texto.normalize(descricao == null ? "" : descricao);
        if (cartao) {
            // no cartão, o que entra é pagamento da fatura ou estorno. Estorno é receita de verdade.
            if (tipo == Tipo.RECEITA && !s.contains("estorno") && (PAGAMENTO_NO_CARTAO.matcher(s).find()
                    || "PAYMENT".equals(tipoBanco) && s.contains("pag"))) {
                return Transferencia.PAGAMENTO_FATURA;
            }
            return null;
        }
        if (FATURA_NA_CONTA.matcher(s).find() && !s.startsWith("compra")) {
            return Transferencia.PAGAMENTO_FATURA;
        }
        if (INVESTIMENTO.matcher(s).find() && !s.contains("rendimento") && !s.contains("juros")) {
            return Transferencia.INVESTIMENTO;
        }
        return null;
    }

    /** Pix, TED, DOC e transferência: as linhas que podem ir para o próprio titular em outro banco. */
    private static final Pattern PIX_OU_TED = Pattern.compile("^(pix|ted|doc|transf|transferencia)\\b");
    /** Partículas de nome que não identificam ninguém sozinhas. */
    private static final java.util.Set<String> PARTICULAS = java.util.Set.of("da", "de", "do", "das", "dos", "e");

    /**
     * Pix, TED ou transferência para o próprio titular (ou vinda dele), pelo nome. Precisa do
     * primeiro nome e de mais um sobrenome do titular, porque o banco costuma cortar o nome
     * ("ANA DEMO SILV"). Só o primeiro nome não basta: "Pix para Ana" pode ser outra Ana.
     * Na dúvida devolve false, e a linha conta como gasto ou entrada normal.
     */
    public static boolean paraOProprioTitular(String descricao, String nomeTitular) {
        if (descricao == null || nomeTitular == null) {
            return false;
        }
        String s = Texto.normalize(descricao);
        if (!PIX_OU_TED.matcher(s).find()) {
            return false;
        }
        List<String> titular = nomes(nomeTitular);
        if (titular.size() < 2) {
            return false;
        }
        List<String> quem = nomes(essencia(descricao));
        if (quem.isEmpty() || !quem.getFirst().equals(titular.getFirst())) {
            return false;
        }
        java.util.Set<String> sobrenomes = new java.util.HashSet<>(titular.subList(1, titular.size()));
        for (String q : quem.subList(1, quem.size())) {
            // nome cortado pelo banco: "silv" vale por "silva" (com pelo menos 3 letras)
            if (sobrenomes.contains(q) || q.length() >= 3 && sobrenomes.stream().anyMatch(n -> n.startsWith(q))) {
                return true;
            }
        }
        return false;
    }

    private static List<String> nomes(String texto) {
        return java.util.Arrays.stream(Texto.normalize(texto).replaceAll("[^a-z ]", " ").split("\\s+"))
                .filter(p -> p.length() >= 2 && !PARTICULAS.contains(p)).toList();
    }

    /** Pix, TED e pagamentos: o tipo de linha que pode ser o outro lado de uma transferência entre contas suas. */
    private static final Pattern PODE_SER_ENTRE_CONTAS = Pattern.compile(
            "\\b(pix|transf|transferencia|ted|doc|pagamento|pagto|pgto|pag|fatura|cartao|aplicacao|resgate|"
                    + "poupanca|deposito|debito conta|credito em conta)\\b");

    public static boolean podeSerEntreContas(String descricao) {
        return PODE_SER_ENTRE_CONTAS.matcher(Texto.normalize(descricao == null ? "" : descricao)).find();
    }

    /** Parcela n de total, e a descrição sem o pedaço da parcela. */
    public record Parcela(int numero, int total, String base) {
    }

    private static final Pattern PARC = Pattern.compile(
            "\\b(?:parc(?:ela)?\\.?)\\s*(\\d{1,2})\\s*(?:/|de)\\s*(\\d{1,2})\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern DE = Pattern.compile("\\b(\\d{1,2}) de (\\d{1,2})\\b", Pattern.CASE_INSENSITIVE);
    /** "3/10" solto, que não seja data com hora ("05/11 10:22") nem data com ano ("05/11/2026"). */
    private static final Pattern BARRA = Pattern.compile("(?<![\\d/])(\\d{1,2})/(\\d{1,2})(?![\\d/])(?!\\s*\\d{1,2}:\\d{2})");

    /**
     * A parcela escrita na descrição, ou null. "3/10" e "03 DE 10" soltos só valem em cartão
     * (no extrato da conta, "05/11" é a data do Pix).
     */
    public static Parcela parcela(String descricao, boolean cartao) {
        if (descricao == null) {
            return null;
        }
        Parcela p = achar(PARC, descricao);
        if (p == null && cartao) {
            p = achar(DE, descricao);
        }
        if (p == null && cartao) {
            p = achar(BARRA, descricao);
        }
        return p;
    }

    private static Parcela achar(Pattern padrao, String descricao) {
        Matcher m = padrao.matcher(descricao);
        while (m.find()) {
            int n = Integer.parseInt(m.group(1));
            int total = Integer.parseInt(m.group(2));
            if (n >= 1 && total >= 2 && n <= total && total <= 48) {
                String base = (descricao.substring(0, m.start()) + " " + descricao.substring(m.end()))
                        .replaceAll("\\s*[*·-]\\s*$", "").replaceAll("\\s+", " ").strip();
                return new Parcela(n, total, base.isEmpty() ? descricao.strip() : base);
            }
        }
        return null;
    }
}
