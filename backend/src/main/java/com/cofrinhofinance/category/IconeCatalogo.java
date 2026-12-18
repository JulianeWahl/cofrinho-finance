package com.cofrinhofinance.category;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * Ícones das categorias. O banco guarda a chave (ex.: "carrinho"); o app desenha o ícone
 * dela e o bot do Telegram mostra o emoji daqui. A lista é a mesma do frontend
 * (components/categoryIcons.tsx): ao criar um ícone novo, ponha nos dois lugares.
 */
public final class IconeCatalogo {

    /** Chave do ícone para categorias sem ícone ou com um que não existe mais. */
    public static final String PADRAO = "etiqueta";

    /** Cores do tile (o nome do token no frontend). */
    public static final Set<String> CORES =
            Set.of("azul", "laranja", "turquesa", "amarelo", "rosa", "verde", "roxo", "cinza");

    private static final Map<String, String> EMOJI = new LinkedHashMap<>();

    static {
        EMOJI.put("carrinho", "🛒");
        EMOJI.put("prato", "🍽️");
        EMOJI.put("talheres", "🍴");
        EMOJI.put("cafe", "☕");
        EMOJI.put("pizza", "🍕");
        EMOJI.put("bebida", "🍺");
        EMOJI.put("casa", "🏠");
        EMOJI.put("chave", "🔑");
        EMOJI.put("lampada", "💡");
        EMOJI.put("internet", "📶");
        EMOJI.put("recibo", "🧾");
        EMOJI.put("ferramenta", "🔧");
        EMOJI.put("limpeza", "🧹");
        EMOJI.put("carro", "🚗");
        EMOJI.put("combustivel", "⛽");
        EMOJI.put("onibus", "🚌");
        EMOJI.put("aviao", "✈️");
        EMOJI.put("hospital", "🏥");
        EMOJI.put("remedio", "💊");
        EMOJI.put("academia", "🏋️");
        EMOJI.put("beleza", "💄");
        EMOJI.put("livros", "📚");
        EMOJI.put("formatura", "🎓");
        EMOJI.put("cinema", "🎬");
        EMOJI.put("jogo", "🎮");
        EMOJI.put("musica", "🎵");
        EMOJI.put("tv", "📺");
        EMOJI.put("sacola", "🛍️");
        EMOJI.put("roupa", "👕");
        EMOJI.put("presente", "🎁");
        EMOJI.put("cachorro", "🐶");
        EMOJI.put("gato", "🐱");
        EMOJI.put("bebe", "👶");
        EMOJI.put("caixa", "📦");
        EMOJI.put("maleta", "💼");
        EMOJI.put("notebook", "💻");
        EMOJI.put("grafico", "📈");
        EMOJI.put("dinheiro", "💰");
        EMOJI.put("banco", "🏦");
        EMOJI.put("planta", "🌱");
        EMOJI.put(PADRAO, "🏷️");
    }

    private IconeCatalogo() {
    }

    public static boolean existe(String chave) {
        return chave != null && EMOJI.containsKey(chave);
    }

    /** Emoji do ícone, para o bot. Chave vazia ou desconhecida usa o da etiqueta. */
    public static String emoji(String chave) {
        return EMOJI.getOrDefault(chave == null ? PADRAO : chave, EMOJI.get(PADRAO));
    }

    /** "🛒 Mercado": nome com o emoji na frente, para as mensagens do bot. */
    public static String comEmoji(String chave, String nome) {
        return emoji(chave) + " " + nome;
    }

    static Map<String, String> todos() {
        return Map.copyOf(EMOJI);
    }
}
