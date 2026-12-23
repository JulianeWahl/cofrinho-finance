package com.cofrinhofinance.auth;

import com.cofrinhofinance.admin.Configuracao;
import com.cofrinhofinance.common.validacao.Limites;

import java.time.Clock;
import java.time.Instant;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.auth.VerificadorGoogle.TokenGoogleInvalidoException;
import com.cofrinhofinance.category.CategoryService;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.ForbiddenException;
import com.cofrinhofinance.config.AppProperties;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;

/**
 * Entrar com Google. Senha e Google com o mesmo e-mail são a mesma conta; a ligação só
 * acontece com o e-mail confirmado pelo Google (email_verified). Conta nova segue o modo
 * do cadastro: ABERTO cria, CONVITE só com convite para o e-mail, FECHADO não cria.
 */
@Service
class GoogleService {

    static final String TOKEN_INVALIDO = "Não deu para confirmar a sua conta Google. Tente de novo.";
    static final String EMAIL_NAO_VERIFICADO =
            "O Google ainda não confirmou este e-mail. Confirme no Google ou entre com e-mail e senha.";
    static final String SEM_CONTA = "Este e-mail não tem conta neste cofrinho.";

    private final VerificadorGoogle verificador;
    private final OwnerRepository owners;
    private final ConviteService convites;
    private final CategoryService categorias;
    private final SessaoService sessoes;
    private final AuthService auth;
    private final LoginAttemptLimiter limiter;
    private final AppProperties props;
    private final Configuracao configuracao;
    private final Clock clock;

    GoogleService(VerificadorGoogle verificador, OwnerRepository owners, ConviteService convites,
                  CategoryService categorias, SessaoService sessoes, AuthService auth, LoginAttemptLimiter limiter,
                  AppProperties props, Configuracao configuracao, Clock clock) {
        this.verificador = verificador;
        this.owners = owners;
        this.convites = convites;
        this.categorias = categorias;
        this.sessoes = sessoes;
        this.auth = auth;
        this.limiter = limiter;
        this.props = props;
        this.configuracao = configuracao;
        this.clock = clock;
    }

    @Transactional(noRollbackFor = {BusinessException.class, ForbiddenException.class})
    LoginResponse entrar(String credencial, String tokenDoConvite, String ip, String aparelho) {
        String chaveIp = LoginAttemptLimiter.ip(ip);
        limiter.check(chaveIp, LoginAttemptLimiter.MAX_POR_IP);
        if (!props.google().configurado()) {
            throw new BusinessException("Entrar com Google não está ligado neste cofrinho.");
        }
        IdentidadeGoogle g;
        try {
            g = verificador.verificar(credencial);
        } catch (TokenGoogleInvalidoException e) {
            limiter.recordFailure(chaveIp);
            throw new BusinessException(TOKEN_INVALIDO);
        }
        if (!g.emailVerificado()) {
            limiter.recordFailure(chaveIp);
            throw new BusinessException(EMAIL_NAO_VERIFICADO);
        }
        String email = AuthService.normalizar(g.email());
        limiter.check(email);
        Instant agora = clock.instant();

        Owner o = owners.findByGoogleSub(g.sub()).or(() -> owners.findByEmail(email)).orElse(null);
        if (o != null) {
            if (o.isDesativado()) {
                throw new ForbiddenException(AuthService.DESATIVADA);
            }
            if (o.getGoogleSub() != null && !o.getGoogleSub().equals(g.sub())) {
                limiter.recordFailure(chaveIp);
                limiter.recordFailure(email);
                throw new ForbiddenException("Esta conta está ligada a outra conta Google.");
            }
            boolean preCadastrada = !o.isEmailConfirmado();
            if (preCadastrada) {
                // conta pré-cadastrada que nunca confirmou o e-mail: quem a criou pode saber a senha.
                // Quem prova o e-mail agora é o dono: a senha some e as sessões abertas caem.
                o.setSenhaHash(null);
                o.confirmarEmail(agora);
            }
            o.ligarGoogle(g.sub());
            if (preCadastrada) {
                // por último: a revogação em lote grava o que está pendente e limpa o contexto do JPA
                sessoes.encerrarOutras(o.getId(), null);
            }
            limiter.reset(email);
            return auth.entrar(o, aparelho);
        }

        Convite convite = switch (configuracao.modoCadastro()) {
            case FECHADO -> {
                limiter.recordFailure(chaveIp);
                throw new ForbiddenException(SEM_CONTA);
            }
            case CONVITE -> convites.paraGoogle(tokenDoConvite, email);
            case ABERTO -> null;
        };
        Owner novo = new Owner(nome(g), email, null);
        novo.confirmarEmail(agora);
        novo.ligarGoogle(g.sub());
        novo = owners.save(novo);
        categorias.criarPadrao(novo.getId());
        if (convite != null) {
            convite.usar(novo.getId(), agora);
        }
        return auth.entrar(novo, aparelho);
    }

    private static String nome(IdentidadeGoogle g) {
        String n = g.nome() == null ? "" : g.nome().strip();
        if (n.isEmpty()) {
            n = g.email().substring(0, Math.max(1, g.email().indexOf('@')));
        }
        return Limites.limitar(n, Limites.NOME);
    }
}
