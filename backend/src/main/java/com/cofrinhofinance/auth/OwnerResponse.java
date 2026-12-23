package com.cofrinhofinance.auth;

import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.Papel;

/** Dados públicos do usuário logado (nunca inclui hash de senha nem chat do Telegram). */
public record OwnerResponse(Long id, String nome, String email, boolean admin, Papel papel, boolean temSenha, boolean google,
                            boolean tourVisto, int avatar) {

    static OwnerResponse of(Owner o) {
        return new OwnerResponse(o.getId(), o.getNome(), o.getEmail(), o.isAdmin(), o.getPapel(), o.temSenha(),
                o.getGoogleSub() != null, o.isTourVisto(), o.getAvatar());
    }
}
