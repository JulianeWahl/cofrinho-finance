package com.cofrinhofinance.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import com.cofrinhofinance.admin.RegistroAdmin;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.ForbiddenException;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.config.AppProperties;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;

/** Convites de cadastro: só admin cria, lista e cancela. Valem 7 dias e uma vez. */
@Service
class ConviteService {

    static final Duration VALIDADE = Duration.ofDays(7);

    enum Situacao { PENDENTE, USADO, VENCIDO }

    record ConviteCriado(Long id, String email, String link, Instant expiraEm) {
    }

    record ConviteResumo(Long id, String email, Situacao situacao, Instant criadoEm, Instant expiraEm,
                         Instant usadoEm, String usadoPor) {
    }

    record ConvitePublico(String email) {
    }

    private final ConviteRepository convites;
    private final OwnerRepository owners;
    private final AppProperties props;
    private final Clock clock;
    private final RegistroAdmin registro;

    ConviteService(ConviteRepository convites, OwnerRepository owners, AppProperties props, Clock clock,
                   RegistroAdmin registro) {
        this.convites = convites;
        this.owners = owners;
        this.props = props;
        this.clock = clock;
        this.registro = registro;
    }

    @Transactional
    ConviteCriado criar(Long ownerId, String email) {
        exigirAdmin(ownerId);
        String token = Segredos.token();
        String paraQuem = StringUtils.hasText(email) ? AuthService.normalizar(email) : null;
        Instant agora = clock.instant();
        Convite c = convites.save(new Convite(Segredos.sha256(token), ownerId, paraQuem, agora, agora.plus(VALIDADE)));
        registro.registrar(ownerId, RegistroAdmin.Acao.CONVITE_CRIADO, null, paraQuem,
                paraQuem == null ? "convite para qualquer e-mail" : null);
        String base = props.url().replaceAll("/+$", "");
        return new ConviteCriado(c.getId(), paraQuem, base + "/cadastro?convite=" + token, c.getExpiraEm());
    }

    @Transactional(readOnly = true)
    List<ConviteResumo> listar(Long ownerId) {
        exigirAdmin(ownerId);
        List<Convite> todos = convites.findAllByOrderByCriadoEmDescIdDesc();
        Map<Long, String> nomes = owners.findAllById(todos.stream().map(Convite::getUsadoPor)
                        .filter(java.util.Objects::nonNull).toList()).stream()
                .collect(Collectors.toMap(Owner::getId, Owner::getNome, (a, b) -> a));
        Instant agora = clock.instant();
        Function<Convite, Situacao> situacao = c -> c.getUsadoEm() != null ? Situacao.USADO
                : c.valido(agora) ? Situacao.PENDENTE : Situacao.VENCIDO;
        return todos.stream().map(c -> new ConviteResumo(c.getId(), c.getEmail(), situacao.apply(c), c.getCriadoEm(),
                c.getExpiraEm(), c.getUsadoEm(), c.getUsadoPor() == null ? null : nomes.get(c.getUsadoPor()))).toList();
    }

    @Transactional
    void cancelar(Long ownerId, Long id) {
        exigirAdmin(ownerId);
        Convite c = convites.findById(id).orElseThrow(() -> new NotFoundException("Convite " + id + " não encontrado."));
        if (c.getUsadoEm() != null) {
            throw new BusinessException("Este convite já foi usado e não pode ser cancelado.");
        }
        registro.registrar(ownerId, RegistroAdmin.Acao.CONVITE_REVOGADO, null, c.getEmail(),
                c.getEmail() == null ? "convite para qualquer e-mail" : null);
        convites.delete(c);
    }

    /** Para a tela de cadastro: o convite do link ainda vale? */
    @Transactional(readOnly = true)
    ConvitePublico consultar(String token) {
        return convites.findByTokenHash(Segredos.sha256(token == null ? "" : token))
                .filter(c -> c.valido(clock.instant()))
                .map(c -> new ConvitePublico(c.getEmail()))
                .orElseThrow(() -> new NotFoundException("Este convite não vale mais. Peça um novo a quem te convidou."));
    }

    /** No cadastro com CADASTRO=CONVITE: o convite tem que valer e servir para este e-mail. */
    Convite paraCadastro(String token, String email) {
        if (!StringUtils.hasText(token)) {
            throw new BusinessException("Para criar uma conta neste cofrinho, você precisa de um convite.");
        }
        Convite c = convites.travarPeloHash(Segredos.sha256(token.trim()))
                .filter(x -> x.valido(clock.instant()))
                .orElseThrow(() -> new BusinessException("Este convite não vale mais. Peça um novo a quem te convidou."));
        if (!c.serve(email)) {
            throw new BusinessException("Este convite é para outro e-mail.");
        }
        return c;
    }

    /**
     * Cadastro pelo Google no modo CONVITE: com o link de convite, vale o do link; sem ele,
     * só se houver um convite ainda valendo feito para este e-mail.
     */
    Convite paraGoogle(String token, String email) {
        if (StringUtils.hasText(token)) {
            return paraCadastro(token, email);
        }
        return convites.travarValidosPara(email, clock.instant()).stream().findFirst()
                .orElseThrow(() -> new ForbiddenException(
                        "Este e-mail não tem convite neste cofrinho. Peça um a quem administra."));
    }

    private void exigirAdmin(Long ownerId) {
        owners.findById(ownerId).filter(Owner::isAdmin)
                .orElseThrow(() -> new ForbiddenException("Só quem administra o cofrinho pode cuidar dos convites."));
    }
}
