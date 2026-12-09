package com.cofrinhofinance.importacao;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.cofrinhofinance.common.Texto;
import com.cofrinhofinance.common.Tipo;

/**
 * Sugere a categoria de um lançamento importado.
 * <ol>
 * <li>Histórico: se você já classificou algo com a mesma "chave" de descrição
 * (sem números e pontuação, primeiras palavras), usa a categoria mais usada.</li>
 * <li>Palavras-chave de estabelecimentos comuns (iFood, Uber, Netflix...).</li>
 * <li>Senão, "Outros" do tipo.</li>
 * </ol>
 * Puro: recebe as categorias e o histórico prontos.
 */
public final class CategorySuggester {

    /** Categoria conhecida (id, nome, tipo). */
    public record Cat(Long id, String nome, Tipo tipo) {
    }

    /** Um lançamento já classificado por você. */
    public record Historico(String descricao, Long categoryId, Tipo tipo) {
    }

    /** Palavra-chave (em texto normalizado, com limites de palavra) → nome da categoria. */
    private static final Map<String, List<String>> DESPESAS = new LinkedHashMap<>();
    private static final Map<String, List<String>> RECEITAS = new LinkedHashMap<>();

    static {
        DESPESAS.put("assinaturas", List.of("netflix", "spotify", "disney", "hbo", "hbomax", "prime video", "amazon prime",
                "youtube premium", "youtubepremium", "apple com bill", "icloud", "google one", "deezer", "globoplay",
                "paramount", "crunchyroll", "openai", "chatgpt", "microsoft", "adobe", "canva", "duolingo"));
        DESPESAS.put("restaurante", List.of("ifood", "rappi", "restaurante", "lanchonete", "padaria", "pizzaria", "burger",
                "mcdonalds", "mc donalds", "bk brasil", "burger king", "subway", "starbucks", "cafeteria", "outback",
                "habibs", "spoleto", "giraffas", "churrascaria", "sorveteria", "bar e restaurante", "ze delivery"));
        DESPESAS.put("mercado", List.of("supermercado", "mercado", "carrefour", "pao de acucar", "assai", "atacadao",
                "hortifruti", "zaffari", "sams club", "big bompreco", "guanabara", "prezunic", "mambo", "st marche",
                "oba hortifruti", "sonda", "condor", "angeloni", "savegnago", "hipermercado", "atacarejo", "mercearia",
                "acougue", "sacolao"));
        DESPESAS.put("transporte", List.of("uber", "99app", "99 app", "99pop", "99 pop", "cabify", "posto", "shell",
                "ipiranga", "petrobras", "br mania", "combustivel", "estacionamento", "estapar", "sem parar", "semparar",
                "veloe", "conectcar", "metro", "bilhete unico", "cptm", "pedagio", "zul digital", "bike itau"));
        DESPESAS.put("saude", List.of("farmacia", "drogaria", "droga raia", "drogasil", "pague menos", "panvel",
                "hospital", "clinica", "laboratorio", "unimed", "amil", "sulamerica", "odonto", "dentista", "fleury",
                "dasa", "psicolog"));
        DESPESAS.put("contas", List.of("enel", "cemig", "copel", "sabesp", "cedae", "comgas", "light sa", "celesc",
                "coelba", "energia", "conta de luz", "agua e esgoto", "vivo", "claro", "tim celular", "tim s a", "oi movel",
                "internet", "telefonica"));
        DESPESAS.put("moradia", List.of("aluguel", "condominio", "iptu", "quintoandar", "quinto andar", "imobiliaria"));
        DESPESAS.put("educacao", List.of("escola", "faculdade", "universidade", "curso", "udemy", "alura", "coursera",
                "livraria", "mensalidade escolar"));
        DESPESAS.put("lazer", List.of("cinema", "cinemark", "ingresso", "sympla", "eventim", "steam", "playstation",
                "xbox", "nintendo", "teatro", "show", "parque", "kinoplex"));
        DESPESAS.put("compras", List.of("amazon", "mercadolivre", "mercado livre", "mercadopago", "shopee", "magalu",
                "magazine luiza", "americanas", "aliexpress", "shein", "renner", "riachuelo", "c a modas", "zara",
                "casas bahia", "kabum", "centauro", "netshoes", "leroy merlin", "ikea", "tok stok"));

        RECEITAS.put("salario", List.of("salario", "folha de pagamento", "folha pgto", "pagamento de salario", "proventos",
                "remuneracao", "ordenado"));
        RECEITAS.put("investimentos", List.of("rendimento", "rendimentos", "juros", "dividendo", "dividendos", "jcp",
                "resgate", "cdb", "tesouro direto", "aplicacao automatica", "rend pago"));
    }

    private final Map<String, Cat> porNome = new HashMap<>();
    private final Map<Long, Cat> porId = new HashMap<>();
    /** chave da descrição → (categoria → vezes usada). */
    private final Map<String, Map<Long, Integer>> aprendido = new HashMap<>();

    public CategorySuggester(List<Cat> categorias, List<Historico> historico) {
        for (Cat c : categorias) {
            porNome.putIfAbsent(Texto.normalize(c.nome()) + "|" + c.tipo(), c);
            porId.put(c.id(), c);
        }
        for (Historico h : historico) {
            String k = chave(h.descricao());
            if (!k.isEmpty() && porId.containsKey(h.categoryId())) {
                aprendido.computeIfAbsent(k + "|" + h.tipo(), x -> new HashMap<>()).merge(h.categoryId(), 1, Integer::sum);
            }
        }
    }

    /** Sugestão e de onde ela veio. */
    public record Sugestao(Cat categoria, Motivo motivo) {
    }

    public enum Motivo {
        HISTORICO, PALAVRA_CHAVE, PADRAO
    }

    public Sugestao sugerir(String descricao, Tipo tipo) {
        Map<Long, Integer> visto = aprendido.get(chave(descricao) + "|" + tipo);
        if (visto != null) {
            Long id = visto.entrySet().stream().max(Map.Entry.comparingByValue()).orElseThrow().getKey();
            return new Sugestao(porId.get(id), Motivo.HISTORICO);
        }
        String texto = " " + Texto.chave(descricao) + " ";
        for (Map.Entry<String, List<String>> e : (tipo == Tipo.DESPESA ? DESPESAS : RECEITAS).entrySet()) {
            for (String palavra : e.getValue()) {
                if (contem(texto, palavra)) {
                    Cat c = porNome.get(e.getKey() + "|" + tipo);
                    if (c != null) {
                        return new Sugestao(c, Motivo.PALAVRA_CHAVE);
                    }
                }
            }
        }
        Cat outros = porNome.get("outros|" + tipo);
        return new Sugestao(outros, Motivo.PADRAO);
    }

    /** Palavra inteira: "uber" casa "uber trip", mas "tim" não casa "otimo". */
    private static boolean contem(String texto, String palavra) {
        return texto.contains(" " + Texto.chave(palavra) + " ");
    }

    /**
     * As 3 primeiras palavras (de 2+ letras) da descrição sem números/pontuação:
     * "UBER *TRIP 1234 SAO PAULO" → "uber trip sao". Evita que o número da
     * compra ou a data atrapalhem o reconhecimento.
     */
    static String chave(String descricao) {
        String[] partes = Texto.chave(descricao).split(" ");
        StringBuilder sb = new StringBuilder();
        int n = 0;
        for (String p : partes) {
            if (p.length() >= 2 && n < 3) {
                sb.append(n++ == 0 ? "" : " ").append(p);
            }
        }
        return sb.toString();
    }
}
