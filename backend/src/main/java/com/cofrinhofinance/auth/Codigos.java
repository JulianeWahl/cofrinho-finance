package com.cofrinhofinance.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.auth.CodigoEmail.Finalidade;
import com.cofrinhofinance.email.Emails;
import com.cofrinhofinance.owner.Owner;

/**
 * Gera, envia e confere os códigos de 6 dígitos.
 * Valem 10 minutos, uma vez, com até 5 tentativas; pedir outro invalida o anterior.
 * Reenvio: no máximo um por minuto e 5 por hora para cada e-mail e finalidade.
 */
@Service
class Codigos {

    static final Duration VALIDADE = Duration.ofMinutes(10);
    static final int MAX_TENTATIVAS = 5;
    static final Duration INTERVALO_MINIMO = Duration.ofSeconds(60);
    static final int MAX_POR_HORA = 5;

    private static final Logger log = LoggerFactory.getLogger(Codigos.class);

    private final CodigoEmailRepository codigos;
    private final PasswordEncoder encoder;
    private final Emails emails;
    private final Clock clock;
    /** Para quem não existe, o BCrypt roda do mesmo jeito (o tempo não entrega nada). */
    private final String hashDescartavel;

    Codigos(CodigoEmailRepository codigos, PasswordEncoder encoder, Emails emails, Clock clock) {
        this.codigos = codigos;
        this.encoder = encoder;
        this.emails = emails;
        this.clock = clock;
        this.hashDescartavel = encoder.encode("000000");
    }

    /** Cria um código novo e manda por e-mail. Devolve false se o limite de reenvio segurou o pedido. */
    @Transactional(propagation = Propagation.MANDATORY)
    boolean enviar(Owner owner, Finalidade finalidade) {
        Instant agora = clock.instant();
        boolean cedoDemais = codigos.countByOwnerIdAndFinalidadeAndCriadoEmAfter(
                owner.getId(), finalidade, agora.minus(INTERVALO_MINIMO)) > 0;
        if (cedoDemais || codigos.countByOwnerIdAndFinalidadeAndCriadoEmAfter(
                owner.getId(), finalidade, agora.minus(Duration.ofHours(1))) >= MAX_POR_HORA) {
            log.info("Código de {} para {} não reenviado: limite de reenvio.", finalidade, Emails.mascarar(owner.getEmail()));
            return false;
        }

        codigos.findByOwnerIdAndFinalidadeAndUsadoEmIsNull(owner.getId(), finalidade).forEach(c -> c.encerrar(agora));
        String codigo = Segredos.codigo();
        codigos.save(new CodigoEmail(owner.getId(), finalidade, encoder.encode(codigo), agora, agora.plus(VALIDADE)));
        emails.enviar(owner.getEmail(), assunto(codigo, finalidade), texto(owner, codigo, finalidade));
        return true;
    }

    /**
     * Confere o código mais recente. Cada conferência conta uma tentativa (gravada mesmo que
     * quem chamou dê erro depois: veja o noRollbackFor nos serviços). Certo = código encerrado.
     *
     * @param owner null quando o e-mail não existe (a resposta e o tempo são os mesmos)
     */
    @Transactional(propagation = Propagation.MANDATORY)
    boolean conferir(Owner owner, Finalidade finalidade, String codigo) {
        Instant agora = clock.instant();
        String digitado = codigo == null ? "" : codigo.replaceAll("\\s", "");
        Optional<CodigoEmail> c = owner == null ? Optional.empty()
                : codigos.findFirstByOwnerIdAndFinalidadeOrderByCriadoEmDescIdDesc(owner.getId(), finalidade);
        if (c.isEmpty() || !c.get().aceitaTentativa(agora, MAX_TENTATIVAS) || !digitado.matches("\\d{6}")) {
            encoder.matches(digitado, hashDescartavel);
            return false;
        }
        c.get().tentou();
        if (!encoder.matches(digitado, c.get().getCodigoHash())) {
            return false;
        }
        c.get().encerrar(agora);
        return true;
    }

    /** Depois de trocar a senha, nenhum código de nova senha antigo pode continuar valendo. */
    @Transactional(propagation = Propagation.MANDATORY)
    void encerrarTodos(Long ownerId, Finalidade finalidade) {
        Instant agora = clock.instant();
        codigos.findByOwnerIdAndFinalidadeAndUsadoEmIsNull(ownerId, finalidade).forEach(c -> c.encerrar(agora));
    }

    private static String assunto(String codigo, Finalidade f) {
        return f == Finalidade.CONFIRMAR_EMAIL
                ? codigo + " é o código para confirmar seu e-mail no cofrinho"
                : codigo + " é o código para criar uma senha nova no cofrinho";
    }

    private static String texto(Owner o, String codigo, Finalidade f) {
        String pedido = f == Finalidade.CONFIRMAR_EMAIL
                ? "Para confirmar seu e-mail no cofrinho, digite este código:"
                : "Para criar uma senha nova no cofrinho, digite este código:";
        String seNaoFoiVoce = f == Finalidade.CONFIRMAR_EMAIL
                ? "Se não foi você que criou a conta, é só ignorar este e-mail."
                : "Se não foi você que pediu, é só ignorar este e-mail: a sua senha continua a mesma.";
        return """
                Olá, %s!

                %s

                    %s

                O código vale por 10 minutos e só pode ser usado uma vez.
                %s
                """.formatted(o.getNome(), pedido, codigo, seNaoFoiVoce);
    }
}
