package com.cofrinhofinance.insight;

/**
 * Uma observação sobre as finanças, escrita na voz do cofrinho.
 *
 * @param codigo     identificador estável da regra (ex.: CATEGORIA_EM_ALTA)
 * @param tom        como o frontend deve destacar
 * @param prioridade maior = mais importante; o destaque é o de maior prioridade
 */
public record Insight(String codigo, Tom tom, String emoji, String titulo, String mensagem, int prioridade) {

    public enum Tom {
        /** Algo bom aconteceu. */
        POSITIVO,
        /** Merece atenção. */
        ALERTA,
        /** Informação ou curiosidade. */
        NEUTRO,
        /** Sugestão de ação. */
        DICA
    }
}
