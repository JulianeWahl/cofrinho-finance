package com.cofrinhofinance.auth;

import java.time.Clock;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.admin.RegistroAdmin;
import com.cofrinhofinance.admin.RegistroAdmin.Acao;
import com.cofrinhofinance.auth.CodigoEmail.Finalidade;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;

/**
 * O que o admin pode fazer com a conta de alguém: desativar, reativar e reenviar o código de
 * confirmação. Nunca vê nem mexe em dado financeiro, e não existe "entrar como o usuário".
 * Toda ação fica no registro.
 */
@Service
public class AdminUsuarios {

    private final OwnerRepository owners;
    private final SessaoService sessoes;
    private final Codigos codigos;
    private final RegistroAdmin registro;
    private final Clock clock;

    AdminUsuarios(OwnerRepository owners, SessaoService sessoes, Codigos codigos, RegistroAdmin registro, Clock clock) {
        this.owners = owners;
        this.sessoes = sessoes;
        this.codigos = codigos;
        this.registro = registro;
        this.clock = clock;
    }

    /** A pessoa não entra mais (as sessões caem na hora); os dados ficam. */
    @Transactional
    public void desativar(Long adminId, Long id) {
        Owner o = alvo(id);
        if (o.getId().equals(adminId)) {
            throw new BusinessException("Você não pode desativar a sua própria conta.");
        }
        if (o.isAdmin()) {
            throw new BusinessException("Não dá para desativar outra pessoa que administra o cofrinho.");
        }
        if (o.isDesativado()) {
            return;
        }
        o.desativar(clock.instant());
        registro.registrar(adminId, Acao.USUARIO_DESATIVADO, o.getId(), o.getEmail(), null);
        // por último: a revogação em lote grava o pendente e limpa o contexto do JPA
        sessoes.encerrarOutras(o.getId(), null);
    }

    @Transactional
    public void reativar(Long adminId, Long id) {
        Owner o = alvo(id);
        if (!o.isDesativado()) {
            return;
        }
        o.reativar();
        registro.registrar(adminId, Acao.USUARIO_REATIVADO, o.getId(), o.getEmail(), null);
    }

    /** Só para quem ainda não confirmou o e-mail. Respeita o intervalo mínimo entre códigos. */
    @Transactional
    public void reenviarCodigo(Long adminId, Long id) {
        Owner o = alvo(id);
        if (o.isEmailConfirmado()) {
            throw new BusinessException("Esta pessoa já confirmou o e-mail.");
        }
        if (o.isDesativado()) {
            throw new BusinessException("Reative a conta antes de reenviar o código.");
        }
        if (!codigos.enviar(o, Finalidade.CONFIRMAR_EMAIL)) {
            throw new BusinessException("Um código acabou de ser enviado. Espere um pouco e tente de novo.");
        }
        registro.registrar(adminId, Acao.CODIGO_REENVIADO, o.getId(), o.getEmail(), null);
    }

    private Owner alvo(Long id) {
        return owners.findById(id).orElseThrow(() -> new NotFoundException("Usuário " + id + " não encontrado."));
    }
}
