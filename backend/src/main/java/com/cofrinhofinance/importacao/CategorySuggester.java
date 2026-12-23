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
                "paramount", "crunchyroll", "openai", "chatgpt", "microsoft", "adobe", "canva", "duolingo",
                "netflix com", "spotify brasil", "google play", "google storage", "google youtube", "youtube",
                "apple com", "apple services", "itunes", "amazon prime", "primevideo", "max com", "star plus",
                "telecine", "premiere", "audible", "kindle unlimited", "tidal", "mubi"));
        DESPESAS.put("restaurante", List.of("ifood", "rappi", "restaurante", "lanchonete", "padaria", "pizzaria", "burger",
                "mcdonalds", "mc donalds", "bk brasil", "burger king", "subway", "starbucks", "cafeteria", "outback",
                "habibs", "spoleto", "giraffas", "churrascaria", "sorveteria", "bar e restaurante", "ze delivery",
                "ifd", "ifood com", "aiqfome", "lanches", "pastelaria", "doceria", "confeitaria", "acai", "kfc",
                "popeyes", "pizza", "sushi", "temakeria", "cafe", "bistro", "hamburgueria", "food", "restaurant",
                "restaura", "rest", "doces", "churros", "espetinho", "petiscaria", "choperia", "cervejaria"));
        DESPESAS.put("mercado", List.of("supermercado", "mercado", "carrefour", "pao de acucar", "assai", "atacadao",
                "hortifruti", "zaffari", "sams club", "big bompreco", "guanabara", "prezunic", "mambo", "st marche",
                "oba hortifruti", "sonda", "condor", "angeloni", "savegnago", "hipermercado", "atacarejo", "mercearia",
                "acougue", "sacolao", "supermercados", "supermerc", "mercadinho", "minimercado", "mini mercado",
                "hiper", "atacado", "makro", "bistek", "giassi", "comper", "nacional", "bretas", "dia brasil",
                "super muffato", "muffato", "tenda atacado", "fort atacadista", "max atacadista", "spani",
                "covabra", "hirota", "oxxo", "pao de acucar", "minuto pa", "carrefour express"));
        DESPESAS.put("transporte", List.of("uber", "99app", "99 app", "99pop", "99 pop", "cabify", "posto", "shell",
                "ipiranga", "petrobras", "br mania", "combustivel", "estacionamento", "estapar", "sem parar", "semparar",
                "veloe", "conectcar", "metro", "bilhete unico", "cptm", "pedagio", "zul digital", "bike itau",
                "uber trip", "uber do brasil", "ubr", "99", "99 tecnologia", "99taxi", "99 taxi", "99food",
                "indriver", "buser", "clickbus", "onibus", "rodoviaria", "auto posto", "posto de combustivel",
                "combustiveis", "gasolina", "taxi", "latam", "gol linhas", "azul linhas", "passagem",
                "autopista", "arteris", "ecovias", "ccr", "rodovia", "auto posto", "posto e conveniencia"));
        DESPESAS.put("saude", List.of("farmacia", "drogaria", "droga raia", "drogasil", "pague menos", "panvel",
                "hospital", "clinica", "laboratorio", "unimed", "amil", "sulamerica", "odonto", "dentista", "fleury",
                "dasa", "psicolog", "farma", "farmacias", "drogarias", "raia", "drogaria sao paulo", "pacheco",
                "sao joao farmacias", "nissei", "drogal", "venancio", "extrafarma", "araujo", "ultrafarma",
                "pague menos", "medico", "consultorio", "exame", "otica", "oticas", "fisioterapia"));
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
                "casas bahia", "kabum", "centauro", "netshoes", "leroy merlin", "ikea", "tok stok",
                "amazonmktplc", "amazon marketplace", "amzn", "mercadolivre com", "mlivre", "temu", "pernambucanas",
                "havan", "c&a", "cea", "hering", "decathlon", "kalunga", "drogasil com"));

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
        String texto = " " + palavras(LeitorDescricao.essencia(descricao)) + " ";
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

    /** Palavra inteira: "uber" casa "uber trip", mas "tim" não casa "otimo"; "99" casa "99 tecnologia". */
    private static boolean contem(String texto, String palavra) {
        return texto.contains(" " + palavras(palavra) + " ");
    }

    /** Normalizado, com letras e números separados por espaço ("IFD*IFOOD.COM" → "ifd ifood com"). */
    private static String palavras(String s) {
        return Texto.normalize(s == null ? "" : s).replaceAll("[^a-z0-9 ]", " ").replaceAll("\\s+", " ").strip();
    }

    /**
     * As 3 primeiras palavras (de 2+ letras) do que sobra depois do prefixo do banco, sem números
     * e pontuação: "UBER *TRIP 1234 SAO PAULO" → "uber trip sao";
     * "PIX - ENVIADO - 05/11 10:22 Maria Silva" → "maria silva". Sem tirar o prefixo, todo Pix
     * teria a mesma chave e uma correção ensinaria a categoria errada para todos.
     */
    public static String chave(String descricao) {
        String[] partes = Texto.chave(LeitorDescricao.essencia(descricao)).split(" ");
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
