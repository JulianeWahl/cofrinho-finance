package com.cofrinhofinance.telegram;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Funções puras de interpretação das mensagens do bot (sem Spring, fáceis de testar).
 */
public final class CommandParser {

    private CommandParser() {
    }

    /**
     * Comando já separado.
     *
     * @param name    nome normalizado: minúsculo, sem "/" e sem "@NomeDoBot"; "_" vira "-"
     * @param args    argumentos, sem o "@conta"
     * @param account nome da conta indicado com "@conta" (ou null)
     */
    public record Command(String name, List<String> args, String account) {
    }

    /** Interpreta "/gasto 25,90 Mercado feira @Nubank". Vazio se não for um comando. */
    public static Optional<Command> parse(String text) {
        if (text == null) {
            return Optional.empty();
        }
        String trimmed = text.strip();
        if (!trimmed.startsWith("/") || trimmed.length() == 1) {
            return Optional.empty();
        }
        String[] tokens = trimmed.split("\\s+");
        String name = tokens[0].substring(1);
        int at = name.indexOf('@'); // "/gasto@MeuBot" em grupos
        if (at >= 0) {
            name = name.substring(0, at);
        }
        name = name.toLowerCase(Locale.ROOT).replace('_', '-');

        List<String> args = new ArrayList<>();
        String account = null;
        for (String t : Arrays.asList(tokens).subList(1, tokens.length)) {
            if (account == null && t.length() > 1 && t.startsWith("@")) {
                account = t.substring(1).replace('_', ' ');
            } else {
                args.add(t);
            }
        }
        return Optional.of(new Command(name, List.copyOf(args), account));
    }

    // 1.234,56 | 1234,56 | 1234 | 25.90 | 25.9
    private static final Pattern BR_THOUSANDS = Pattern.compile("\\d{1,3}(\\.\\d{3})+(,\\d{1,2})?");
    private static final Pattern BR_PLAIN = Pattern.compile("\\d+(,\\d{1,2})?");
    private static final Pattern DOT_DECIMAL = Pattern.compile("\\d+\\.\\d{1,2}");
    private static final int MAX_INTEGER_DIGITS = 13; // NUMERIC(15,2)

    /**
     * Valor no formato brasileiro: "25,90", "1.234,56", "1234", "R$ 10".
     * Por conveniência também aceita ponto decimal com até 2 casas ("25.90");
     * "1.234" (3 dígitos após o ponto) é milhar, como no padrão brasileiro.
     *
     * @throws IllegalArgumentException com mensagem para o usuário
     */
    public static BigDecimal parseAmount(String raw) {
        String s = raw == null ? "" : raw.strip().replaceFirst("^(R\\$|€|\\$)", "");
        String normalized;
        if (BR_THOUSANDS.matcher(s).matches()) {
            normalized = s.replace(".", "").replace(',', '.');
        } else if (BR_PLAIN.matcher(s).matches()) {
            normalized = s.replace(',', '.');
        } else if (DOT_DECIMAL.matcher(s).matches()) {
            normalized = s;
        } else {
            throw new IllegalArgumentException("Valor inválido: \"" + raw + "\". Use o formato 25,90.");
        }
        BigDecimal value = new BigDecimal(normalized).setScale(2);
        if (value.signum() <= 0) {
            throw new IllegalArgumentException("O valor precisa ser maior que zero.");
        }
        if (value.precision() - value.scale() > MAX_INTEGER_DIGITS) {
            throw new IllegalArgumentException("Valor grande demais.");
        }
        return value;
    }

    /** Para comparar nomes: minúsculo, sem acentos e sem espaços extras ("Saúde" == "saude"). */
    public static String normalize(String s) {
        String noAccents = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return noAccents.toLowerCase(Locale.ROOT).strip().replaceAll("\\s+", " ");
    }
}
