package com.cofrinhofinance.auth;

import java.time.Clock;
import java.time.Instant;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.auth.CodigoEmail.Finalidade;
import com.cofrinhofinance.category.CategoryService;
import com.cofrinhofinance.admin.Configuracao;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.ForbiddenException;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.config.AppProperties.ModoCadastro;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;

/**
 * Criar conta, confirmar o e-mail, esquecer e trocar a senha.
 * As respostas sem login nunca revelam se um e-mail está cadastrado.
 */
@Service
class CadastroService {

    static final String ENVIADO_SE_PUDER =
            "Se este e-mail puder ser usado, enviamos para ele um código de 6 dígitos.";
    static final String ENVIADO_SE_EXISTIR =
            "Se o e-mail estiver cadastrado, enviamos para ele um código de 6 dígitos.";
    static final String CODIGO_INVALIDO =
            "Código inválido ou vencido. Confira os 6 dígitos ou peça um código novo.";

    record Mensagem(String mensagem) {
    }

    private final OwnerRepository owners;
    private final PasswordEncoder encoder;
    private final Codigos codigos;
    private final ConviteService convites;
    private final CategoryService categorias;
    private final SessaoService sessoes;
    private final AuthService auth;
    private final LoginAttemptLimiter limiter;
    private final Configuracao configuracao;
    private final Clock clock;

    CadastroService(OwnerRepository owners, PasswordEncoder encoder, Codigos codigos, ConviteService convites,
                    CategoryService categorias, SessaoService sessoes, AuthService auth,
                    LoginAttemptLimiter limiter, Configuracao configuracao, Clock clock) {
        this.owners = owners;
        this.encoder = encoder;
        this.codigos = codigos;
        this.convites = convites;
        this.categorias = categorias;
        this.sessoes = sessoes;
        this.auth = auth;
        this.limiter = limiter;
        this.configuracao = configuracao;
        this.clock = clock;
    }

    ModoCadastro modo() {
        return configuracao.modoCadastro();
    }

    /**
     * Cria a conta (e-mail ainda não confirmado) e manda o código. Se o e-mail já existe,
     * nada muda, e a resposta é a mesma; se existe e falta confirmar, só sai um código novo.
     */
    @Transactional
    Mensagem cadastrar(String nome, String emailDigitado, String senha, String tokenDoConvite, String ip) {
        pedidoPorIp(ip);
        String email = AuthService.normalizar(emailDigitado);
        Instant agora = clock.instant();
        Convite convite = switch (modo()) {
            case FECHADO -> throw new ForbiddenException("O cadastro está fechado neste cofrinho.");
            case CONVITE -> convites.paraCadastro(tokenDoConvite, email);
            case ABERTO -> null;
        };
        Senhas.validar(senha, email);

        Owner existente = owners.findByEmail(email).orElse(null);
        if (existente != null) {
            encoder.encode(senha); // o mesmo trabalho do caminho novo: o tempo não entrega nada
            if (!existente.isEmailConfirmado()) {
                codigos.enviar(existente, Finalidade.CONFIRMAR_EMAIL);
            }
            return new Mensagem(ENVIADO_SE_PUDER);
        }

        Owner novo = owners.save(new Owner(nome.trim(), email, encoder.encode(senha)));
        categorias.criarPadrao(novo.getId());
        if (convite != null) {
            convite.usar(novo.getId(), agora);
        }
        codigos.enviar(novo, Finalidade.CONFIRMAR_EMAIL);
        return new Mensagem(ENVIADO_SE_PUDER);
    }

    /** Código certo: e-mail confirmado e a pessoa já entra (devolve o token). */
    @Transactional(noRollbackFor = BusinessException.class)
    LoginResponse confirmarEmail(String emailDigitado, String codigo, String ip, String aparelho) {
        String chaveIp = LoginAttemptLimiter.ip(ip);
        limiter.check(chaveIp, LoginAttemptLimiter.MAX_POR_IP);
        Owner o = owners.findByEmail(AuthService.normalizar(emailDigitado))
                .filter(x -> !x.isEmailConfirmado()).orElse(null);
        if (!codigos.conferir(o, Finalidade.CONFIRMAR_EMAIL, codigo)) {
            limiter.recordFailure(chaveIp);
            throw new BusinessException(CODIGO_INVALIDO);
        }
        o.confirmarEmail(clock.instant());
        return auth.entrar(o, aparelho);
    }

    @Transactional
    Mensagem reenviarCodigo(String emailDigitado, String ip) {
        pedidoPorIp(ip);
        owners.findByEmail(AuthService.normalizar(emailDigitado))
                .filter(o -> !o.isEmailConfirmado())
                .ifPresent(o -> codigos.enviar(o, Finalidade.CONFIRMAR_EMAIL));
        return new Mensagem(ENVIADO_SE_EXISTIR);
    }

    @Transactional
    Mensagem esqueciSenha(String emailDigitado, String ip) {
        pedidoPorIp(ip);
        owners.findByEmail(AuthService.normalizar(emailDigitado))
                .ifPresent(o -> codigos.enviar(o, Finalidade.REDEFINIR_SENHA));
        return new Mensagem(ENVIADO_SE_EXISTIR);
    }

    /**
     * Código certo: senha nova, todas as sessões encerradas. Receber o código prova que o
     * e-mail é da pessoa, então ele também fica confirmado.
     */
    @Transactional(noRollbackFor = BusinessException.class)
    Mensagem redefinirSenha(String emailDigitado, String codigo, String senhaNova, String ip) {
        String chaveIp = LoginAttemptLimiter.ip(ip);
        limiter.check(chaveIp, LoginAttemptLimiter.MAX_POR_IP);
        String email = AuthService.normalizar(emailDigitado);
        Senhas.validar(senhaNova, email);
        Owner o = owners.findByEmail(email).orElse(null);
        if (!codigos.conferir(o, Finalidade.REDEFINIR_SENHA, codigo)) {
            limiter.recordFailure(chaveIp);
            throw new BusinessException(CODIGO_INVALIDO);
        }
        o.setSenhaHash(encoder.encode(senhaNova));
        o.confirmarEmail(clock.instant());
        codigos.encerrarTodos(o.getId(), Finalidade.REDEFINIR_SENHA);
        sessoes.encerrarOutras(o.getId(), null);
        limiter.reset(email);
        return new Mensagem("Senha nova salva. Entre com ela.");
    }

    /** Pedidos que mandam e-mail: no máximo {@value LoginAttemptLimiter#MAX_PEDIDOS_POR_IP} por IP na janela. */
    private void pedidoPorIp(String ip) {
        String chave = "pedido-" + LoginAttemptLimiter.ip(ip);
        limiter.check(chave, LoginAttemptLimiter.MAX_PEDIDOS_POR_IP);
        limiter.recordFailure(chave);
    }

    /** Pede a senha atual; a sessão de quem trocou continua, as outras são encerradas. */
    @Transactional
    Mensagem trocarSenha(Long ownerId, String sidAtual, String senhaAtual, String senhaNova) {
        Owner o = owners.findById(ownerId).orElseThrow(() -> new NotFoundException("Usuário não encontrado."));
        if (!o.temSenha()) {
            throw new BusinessException("Sua conta entra pelo Google e ainda não tem senha. "
                    + "Use \"Esqueci a senha\" na tela de entrada para criar uma.");
        }
        String chave = "troca-de-senha:" + ownerId;
        limiter.check(chave);
        if (!encoder.matches(senhaAtual, o.getSenhaHash())) {
            limiter.recordFailure(chave);
            throw new BusinessException("A senha atual não confere.");
        }
        limiter.reset(chave);
        Senhas.validar(senhaNova, o.getEmail());
        if (encoder.matches(senhaNova, o.getSenhaHash())) {
            throw new BusinessException("A senha nova é igual à atual.");
        }
        o.setSenhaHash(encoder.encode(senhaNova));
        codigos.encerrarTodos(o.getId(), Finalidade.REDEFINIR_SENHA);
        int encerradas = sessoes.encerrarOutras(o.getId(), sidAtual);
        return new Mensagem(encerradas == 0 ? "Senha trocada."
                : encerradas == 1 ? "Senha trocada. O outro aparelho conectado foi desconectado."
                : "Senha trocada. Os outros " + encerradas + " aparelhos conectados foram desconectados.");
    }
}
