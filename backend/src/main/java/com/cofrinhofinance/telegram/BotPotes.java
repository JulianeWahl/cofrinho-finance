package com.cofrinhofinance.telegram;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.cofrinhofinance.category.IconeCatalogo;
import com.cofrinhofinance.common.MoneyFormat;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.pote.PoteDtos.MovimentoRequest;
import com.cofrinhofinance.pote.PoteDtos.Movimentado;
import com.cofrinhofinance.pote.PoteDtos.PoteResponse;
import com.cofrinhofinance.pote.PoteMovimento;
import com.cofrinhofinance.pote.PoteService;

/** /pote: lista os potes ou guarda/retira ("/pote viagem 200", "/pote viagem -50"). */
@Component
class BotPotes {

    static final String USO = "Uso: /pote <nome> <valor>\nex.: /pote viagem 200 (guarda) ou /pote viagem -50 (retira)";
    private static final Locale PT_BR = Locale.of("pt", "BR");

    private final PoteService potes;

    BotPotes(PoteService potes) {
        this.potes = potes;
    }

    String handle(Long ownerId, List<String> args) {
        List<PoteResponse> todos = potes.listar(ownerId);
        if (args.isEmpty()) {
            return listar(todos);
        }
        if (todos.isEmpty()) {
            return "Você ainda não tem potes. Crie o primeiro no app, em Potes.";
        }
        BigDecimal valor = valor(args.getLast());
        if (valor == null || args.size() < 2) {
            return USO;
        }
        PoteResponse pote = achar(todos, String.join(" ", args.subList(0, args.size() - 1)));
        Movimentado m = potes.movimentar(ownerId, pote.id(), new MovimentoRequest(valor, null, null),
                PoteMovimento.Origem.TELEGRAM);
        return resposta(m);
    }

    static String listar(List<PoteResponse> todos) {
        if (todos.isEmpty()) {
            return "Você ainda não tem potes. Crie o primeiro no app, em Potes.";
        }
        return "🫙 Seus potes\n\n" + todos.stream().map(BotPotes::linha).collect(Collectors.joining("\n"));
    }

    static String linha(PoteResponse p) {
        String s = IconeCatalogo.comEmoji(p.icone(), p.nome()) + ": " + MoneyFormat.format(p.guardado(), p.moeda());
        if (p.meta() != null) {
            s += " de " + MoneyFormat.format(p.meta(), p.moeda()) + " (" + Math.round(p.percentual()) + "%)";
        }
        return s + plano(p);
    }

    static String resposta(Movimentado m) {
        PoteResponse p = m.pote();
        BigDecimal v = m.movimento().valor();
        String acao = v.signum() > 0
                ? "✅ Guardado " + MoneyFormat.format(v, p.moeda()) + " em " + p.nome()
                : "↩️ Retirado " + MoneyFormat.format(v.abs(), p.moeda()) + " de " + p.nome();
        String agora = "\nAgora: " + MoneyFormat.format(p.guardado(), p.moeda()) + " de "
                + MoneyFormat.format(p.meta(), p.moeda()) + " (" + Math.round(p.percentual()) + "%)";
        if (m.chegouNaMeta()) {
            return acao + agora + "\n🎉 Meta batida! O pote " + p.nome() + " chegou em "
                    + MoneyFormat.format(p.meta(), p.moeda()) + ".";
        }
        return acao + agora + plano(p);
    }

    /** " · guarde R$ X por mês até jul/27" e afins. */
    static String plano(PoteResponse p) {
        return switch (p.situacao()) {
            case GUARDAR -> " · guarde " + MoneyFormat.format(p.porMes(), p.moeda()) + " por mês até " + mes(p.prazo());
            case ATRASADO -> " · o prazo (" + mes(p.prazo()) + ") passou; faltam " + MoneyFormat.format(p.falta(), p.moeda());
            case COMPLETO -> " · meta batida 🎉";
            case SEM_PRAZO -> " · faltam " + MoneyFormat.format(p.falta(), p.moeda());
            case SEM_META -> " · a meta aparece depois de um mês completo de gastos";
        };
    }

    private static String mes(YearMonth m) {
        return m.getMonth().getDisplayName(TextStyle.SHORT, PT_BR).replace(".", "") + "/"
                + String.valueOf(m.getYear()).substring(2);
    }

    /** "200", "-50", "−50,90", "+10": com sinal; null se não for valor. */
    static BigDecimal valor(String s) {
        String t = s.strip();
        boolean retira = t.startsWith("-") || t.startsWith("−");
        if (retira || t.startsWith("+")) {
            t = t.substring(1);
        }
        try {
            BigDecimal v = CommandParser.parseAmount(t);
            return retira ? v.negate() : v;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    /** Nome igual (sem acento/maiúscula); senão, o único que começa ou contém o que foi digitado. */
    static PoteResponse achar(List<PoteResponse> todos, String ref) {
        String q = CommandParser.normalize(ref);
        List<PoteResponse> iguais = todos.stream().filter(p -> CommandParser.normalize(p.nome()).equals(q)).toList();
        if (iguais.size() == 1) {
            return iguais.getFirst();
        }
        List<PoteResponse> parecidos = todos.stream()
                .filter(p -> CommandParser.normalize(p.nome()).startsWith(q)).toList();
        if (parecidos.isEmpty()) {
            parecidos = todos.stream().filter(p -> CommandParser.normalize(p.nome()).contains(q)).toList();
        }
        if (parecidos.size() == 1) {
            return parecidos.getFirst();
        }
        String nomes = todos.stream().map(PoteResponse::nome).collect(Collectors.joining(", "));
        if (parecidos.isEmpty()) {
            throw new NotFoundException("Pote \"" + ref + "\" não encontrado. Seus potes: " + nomes);
        }
        throw new NotFoundException("Mais de um pote combina com \"" + ref + "\": "
                + parecidos.stream().map(PoteResponse::nome).collect(Collectors.joining(", "))
                + ". Escreva mais do nome.");
    }
}
