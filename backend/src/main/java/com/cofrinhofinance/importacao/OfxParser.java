package com.cofrinhofinance.importacao;

import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.common.validacao.TextoLimpo;

import java.math.BigDecimal;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import com.cofrinhofinance.common.BusinessException;

/**
 * Lê extratos OFX (Open Financial Exchange), o formato que quase todo banco
 * brasileiro exporta em "Exportar extrato".
 * <p>
 * Aceita OFX 1.x (SGML, sem fechar as tags-folha, normalmente em windows-1252)
 * e 2.x (XML). Só lê o necessário: as transações ({@code STMTTRN}), a moeda,
 * a conta e o saldo informado pelo banco. Sem dependências e sem acesso à rede
 * (entidades externas de XML nunca são resolvidas: não há parser XML aqui).
 */
public final class OfxParser {

    /** Limite de segurança: extratos reais têm de dezenas a poucos milhares de lançamentos. */
    static final int MAX_TRANSACOES = 5_000;

    private static final Pattern BLOCO_TRANSACAO =
            Pattern.compile("<STMTTRN>(.*?)</STMTTRN>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern BLOCO_SALDO =
            Pattern.compile("<LEDGERBAL>(.*?)</LEDGERBAL>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    /** Saldo disponível: só usado quando o banco não manda o LEDGERBAL. */
    private static final Pattern BLOCO_DISPONIVEL =
            Pattern.compile("<AVAILBAL>(.*?)</AVAILBAL>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern BLOCO_LISTA =
            Pattern.compile("<BANKTRANLIST>(.*?)(?:<STMTTRN>|</BANKTRANLIST>)", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    /** Tag-folha: {@code <NOME>valor} até o próximo '<' ou fim de linha. */
    private static final Pattern FOLHA = Pattern.compile("<([A-Za-z0-9.]+)>([^<\\r\\n]*)");
    private static final Pattern CHARSET_SGML = Pattern.compile("CHARSET:\\s*([\\w-]+)", Pattern.CASE_INSENSITIVE);
    private static final Pattern ENCODING_XML = Pattern.compile("encoding=[\"']([\\w-]+)[\"']", Pattern.CASE_INSENSITIVE);

    private OfxParser() {
    }

    /** Um extrato lido. {@code saldo}/{@code saldoEm} vêm do banco e podem faltar. */
    public record OfxExtrato(
            String moeda,
            String banco,
            String conta,
            /**
             * identifica a conta no banco: BANKID:ACCTID. Cartão: CC:ACCTID, ou CC: + banco quando a
             * fatura não traz o número (o Banco do Brasil manda ACCTID vazio). Conta sem ACCTID: null.
             */
            String chave,
            boolean cartao,
            LocalDate inicio,
            LocalDate fim,
            BigDecimal saldo,
            LocalDate saldoEm,
            List<ExtratoLinha> linhas) {
    }

    public static OfxExtrato parse(byte[] bytes) {
        String texto = decodificar(bytes);
        if (!texto.toUpperCase(Locale.ROOT).contains("<OFX>")) {
            throw new BusinessException("O arquivo não parece ser um extrato OFX.");
        }

        Map<String, String> topo = folhas(semTransacoes(texto));
        boolean cartao = texto.toUpperCase(Locale.ROOT).contains("<CCSTMTRS>");

        List<ExtratoLinha> linhas = new ArrayList<>();
        Map<String, Integer> repetidas = new HashMap<>();
        Matcher m = BLOCO_TRANSACAO.matcher(texto);
        while (m.find()) {
            if (linhas.size() >= MAX_TRANSACOES) {
                throw new BusinessException("O extrato tem mais de " + MAX_TRANSACOES + " lançamentos. Exporte um período menor.");
            }
            ExtratoLinha linha = transacao(folhas(m.group(1)), repetidas);
            if (linha != null) {
                linhas.add(linha);
            }
        }

        Map<String, String> lista = new HashMap<>();
        Matcher ml = BLOCO_LISTA.matcher(texto);
        if (ml.find()) {
            lista = folhas(ml.group(1));
        }
        Map<String, String> saldo = new HashMap<>();
        Matcher ms = BLOCO_SALDO.matcher(texto);
        if (ms.find()) {
            saldo = folhas(ms.group(1));
        }
        if (valor(saldo.get("BALAMT")) == null) {
            Matcher md = BLOCO_DISPONIVEL.matcher(texto);
            if (md.find()) {
                saldo = folhas(md.group(1));
            }
        }
        String banco = vazioNulo(topo.getOrDefault("ORG", topo.get("BANKID")));

        return new OfxExtrato(
                vazioNulo(topo.get("CURDEF")),
                banco,
                vazioNulo(topo.get("ACCTID")),
                chave(cartao && vazioNulo(topo.get("ACCTID")) == null ? null : topo.get("BANKID"),
                        cartao && vazioNulo(topo.get("ACCTID")) == null && banco != null ? banco : topo.get("ACCTID"),
                        cartao),
                cartao,
                data(lista.get("DTSTART")),
                data(lista.get("DTEND")),
                valor(saldo.get("BALAMT")),
                data(saldo.get("DTASOF")),
                linhas);
    }

    /** "0260" + "12345-6" → "0260:12345-6"; sem espaços, maiúsculas, até 80 caracteres. */
    static String chave(String bankId, String acctId, boolean cartao) {
        String conta = vazioNulo(acctId);
        if (conta == null) {
            return null;
        }
        String banco = cartao ? "CC" : java.util.Objects.requireNonNullElse(vazioNulo(bankId), "?");
        String c = (banco + ":" + conta).replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
        return c.length() <= 80 ? c : c.substring(0, 80);
    }

    private static ExtratoLinha transacao(Map<String, String> f, Map<String, Integer> repetidas) {
        LocalDate data = data(f.get("DTPOSTED"));
        BigDecimal valor = valor(f.get("TRNAMT"));
        if (data == null || valor == null || valor.signum() == 0) {
            return null;
        }
        String descricao = descricao(f.get("NAME"), f.get("MEMO"));
        String fitid = vazioNulo(f.get("FITID"));
        String base = fitid != null
                ? fitid
                // sem FITID: identificador estável a partir do conteúdo (+ ordem, para compras iguais no mesmo dia).
                // O hash usa a descrição inteira, nunca a cortada: reimportar não duplica.
                : "h" + hash(data + "|" + valor.toPlainString() + "|" + descricao);
        int n = repetidas.merge(base, 1, Integer::sum);
        String id = n == 1 ? base : base + "#" + n;
        String tipo = vazioNulo(f.get("TRNTYPE"));
        return new ExtratoLinha(idExterno(id), data, valor, Limites.limitar(descricao, Limites.DESCRICAO_ORIGINAL),
                tipo == null ? null : tipo.toUpperCase(Locale.ROOT));
    }

    /** Até 120 caracteres (coluna id_externo), prefixado com a origem. */
    static String idExterno(String id) {
        String s = "ofx:" + id.strip();
        return s.length() <= 120 ? s : "ofx:h" + hash(id);
    }

    /**
     * NAME e MEMO: cada banco usa um (ou os dois, com informações diferentes). Sem corte:
     * a tela mostra até 140 caracteres e o texto original fica guardado (até 500).
     */
    static String descricao(String name, String memo) {
        String n = limpar(name);
        String m = limpar(memo);
        String d;
        if (n.isEmpty()) {
            d = m;
        } else if (m.isEmpty() || n.equalsIgnoreCase(m) || n.toLowerCase(Locale.ROOT).contains(m.toLowerCase(Locale.ROOT))) {
            d = n;
        } else if (m.toLowerCase(Locale.ROOT).contains(n.toLowerCase(Locale.ROOT))) {
            d = m;
        } else {
            d = n + " · " + m;
        }
        return d;
    }

    private static String limpar(String s) {
        if (s == null) {
            return "";
        }
        return s.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
                .replace("&quot;", "\"").replace("&apos;", "'")
                .replaceAll("\\s+", " ").transform(TextoLimpo::limpar);
    }

    /** "20261205", "20261205120000[-3:BRT]", "20261205120000.000" → 2026-12-05. */
    static LocalDate data(String s) {
        if (s == null || s.strip().length() < 8) {
            return null;
        }
        String d = s.strip().substring(0, 8);
        try {
            return LocalDate.of(Integer.parseInt(d.substring(0, 4)), Integer.parseInt(d.substring(4, 6)),
                    Integer.parseInt(d.substring(6, 8)));
        } catch (NumberFormatException | java.time.DateTimeException e) {
            return null;
        }
    }

    /** "-25.90", "-25,90", "1.234,56", "+100" → BigDecimal com 2 casas. */
    static BigDecimal valor(String s) {
        if (s == null || s.isBlank()) {
            return null;
        }
        String v = s.strip().replace(" ", "");
        if (v.startsWith("+")) {
            v = v.substring(1);
        }
        if (v.contains(",")) {
            v = v.replace(".", "").replace(',', '.');
        }
        try {
            return new BigDecimal(v).setScale(2, java.math.RoundingMode.HALF_UP);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static Map<String, String> folhas(String bloco) {
        Map<String, String> f = new HashMap<>();
        Matcher m = FOLHA.matcher(bloco);
        while (m.find()) {
            String valor = m.group(2).strip();
            if (!valor.isEmpty()) {
                f.putIfAbsent(m.group(1).toUpperCase(Locale.ROOT), valor);
            }
        }
        return f;
    }

    private static String semTransacoes(String texto) {
        return BLOCO_TRANSACAO.matcher(texto).replaceAll("");
    }

    private static String vazioNulo(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }

    /**
     * Usa o charset declarado (CHARSET:1252 no OFX 1.x, encoding="..." no 2.x).
     * Sem declaração: UTF-8 se for válido, senão windows-1252.
     */
    static String decodificar(byte[] bytes) {
        String inicio = new String(bytes, 0, Math.min(bytes.length, 600), StandardCharsets.ISO_8859_1);
        Charset declarado = null;
        Matcher xml = ENCODING_XML.matcher(inicio);
        Matcher sgml = CHARSET_SGML.matcher(inicio);
        if (xml.find()) {
            declarado = charset(xml.group(1));
        } else if (sgml.find()) {
            declarado = charset(sgml.group(1));
        }
        if (declarado != null && !declarado.equals(StandardCharsets.UTF_8)) {
            return new String(bytes, declarado);
        }
        try {
            return StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(bytes)).toString();
        } catch (CharacterCodingException e) {
            return new String(bytes, Charset.forName("windows-1252"));
        }
    }

    private static Charset charset(String nome) {
        String n = nome.strip().toUpperCase(Locale.ROOT);
        try {
            return switch (n) {
                case "1252", "WINDOWS-1252", "CP1252" -> Charset.forName("windows-1252");
                case "NONE", "USASCII", "US-ASCII" -> null;
                case "8859-1", "ISO-8859-1", "LATIN1" -> StandardCharsets.ISO_8859_1;
                default -> Charset.forName(n);
            };
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static String hash(String s) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(d, 0, 16);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
