package com.cofrinhofinance.telegram;

import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.config.AppProperties;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;

/**
 * Liga um chat do Telegram a uma conta: o app gera um código de 6 dígitos (10 minutos,
 * uma vez) e a pessoa manda "/vincular 123456" (ou abre t.me/bot?start=123456).
 * Chat sem vínculo só recebe a explicação: nenhum dado sai antes disso.
 */
@Service
class VinculoService {

    static final Duration VALIDADE = Duration.ofMinutes(10);

    static final String COMO_VINCULAR = """
            👋 Oi! Eu sou o bot do cofrinho.

            Para usar o bot, ligue este chat à sua conta:
            1. No app, abra Configurações › Bot e toque em "Vincular".
            2. Mande aqui o código que aparecer, assim:
            /vincular 123456

            O código vale 10 minutos.""";
    static final String CODIGO_INVALIDO =
            "❌ Código inválido ou vencido. Gere outro no app (Configurações › Bot) e mande de novo.";
    static final String MUITAS_TENTATIVAS =
            "⏳ Muitas tentativas erradas. Espere 15 minutos e gere um código novo no app.";

    /** "/vincular 123456", "/start 123456" (link do app) e "/vincular@meu_bot 123 456". */
    private static final Pattern COMANDO =
            Pattern.compile("^/(vincular|start)(?:@\\w+)?(?:\\s+([\\d\\s]+))?$", Pattern.CASE_INSENSITIVE);

    private static final Logger log = LoggerFactory.getLogger(VinculoService.class);
    private static final SecureRandom RANDOM = new SecureRandom();

    record CodigoGerado(String codigo, Instant expiraEm) {
    }

    private final TelegramVinculoRepository vinculos;
    private final OwnerRepository owners;
    private final TentativasDeVinculo tentativas;
    private final Clock clock;
    private final SecretKeySpec chave;

    VinculoService(TelegramVinculoRepository vinculos, OwnerRepository owners, TentativasDeVinculo tentativas,
                   AppProperties props, Clock clock) {
        this.vinculos = vinculos;
        this.owners = owners;
        this.tentativas = tentativas;
        this.clock = clock;
        this.chave = new SecretKeySpec(props.jwt().secret().getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    /** Código novo; os anteriores deixam de valer. */
    @Transactional
    CodigoGerado gerar(Long ownerId) {
        Instant agora = clock.instant();
        vinculos.findByOwnerIdAndUsadoEmIsNull(ownerId).forEach(v -> v.encerrar(agora));
        String codigo;
        do {
            codigo = "%06d".formatted(RANDOM.nextInt(1_000_000));
        } while (ativo(hash(codigo), agora).isPresent());
        TelegramVinculo v = vinculos.save(new TelegramVinculo(ownerId, hash(codigo), agora, agora.plus(VALIDADE)));
        return new CodigoGerado(codigo, v.getExpiraEm());
    }

    @Transactional(readOnly = true)
    boolean vinculado(Long ownerId) {
        return owners.findById(ownerId).map(o -> o.getTelegramChatId() != null).orElse(false);
    }

    /** O chat deixa de ser desta conta (e os códigos pendentes deixam de valer). */
    @Transactional
    void desvincular(Long ownerId) {
        Owner o = owners.findById(ownerId).orElseThrow(() -> new NotFoundException("Usuário não encontrado."));
        o.setTelegramChatId(null);
        Instant agora = clock.instant();
        vinculos.findByOwnerIdAndUsadoEmIsNull(ownerId).forEach(v -> v.encerrar(agora));
    }

    /** É um pedido de vínculo ("/vincular ..." ou "/start ...")? */
    static boolean ehPedidoDeVinculo(String texto) {
        return texto != null && texto.strip().toLowerCase(java.util.Locale.ROOT).startsWith("/vincular");
    }

    /** Resposta a uma mensagem de um chat que ainda não é de ninguém. */
    @Transactional
    String chatSemVinculo(long chatId, String texto) {
        Matcher m = COMANDO.matcher(texto == null ? "" : texto.strip());
        String codigo = m.matches() && m.group(2) != null ? m.group(2).replaceAll("\\s", "") : null;
        if (codigo == null) {
            return COMO_VINCULAR;
        }
        if (tentativas.bloqueado(chatId)) {
            return MUITAS_TENTATIVAS;
        }
        Instant agora = clock.instant();
        Optional<TelegramVinculo> v = codigo.matches("\\d{6}") ? ativo(hash(codigo), agora) : Optional.empty();
        if (v.isEmpty()) {
            tentativas.errou(chatId);
            return CODIGO_INVALIDO;
        }
        Owner o = owners.findById(v.get().getOwnerId()).orElse(null);
        if (o == null) {
            return CODIGO_INVALIDO;
        }
        v.get().encerrar(agora);
        o.setTelegramChatId(chatId); // se a conta tinha outro chat, ele para de funcionar
        log.info("Telegram vinculado à conta {}.", o.getId());
        return "✅ Pronto, " + primeiroNome(o.getNome()) + "! Este chat agora é do seu cofrinho.\n\n" + BotService.HELP;
    }

    private Optional<TelegramVinculo> ativo(String hash, Instant agora) {
        return vinculos.findByCodigoHashAndUsadoEmIsNullOrderByIdDesc(hash).stream().filter(x -> x.valido(agora)).findFirst();
    }

    private String hash(String codigo) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(chave);
            return HexFormat.of().formatHex(mac.doFinal(("telegram:" + codigo).getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException | InvalidKeyException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String primeiroNome(String nome) {
        String n = nome == null ? "" : nome.strip();
        int espaco = n.indexOf(' ');
        return espaco > 0 ? n.substring(0, espaco) : n;
    }
}
