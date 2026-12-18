package com.cofrinhofinance.auth;

import com.cofrinhofinance.owner.Owner;

/** Dados públicos do usuário logado (nunca inclui hash de senha nem chat do Telegram). */
public record OwnerResponse(Long id, String nome, String email, boolean admin) {

    static OwnerResponse of(Owner o) {
        return new OwnerResponse(o.getId(), o.getNome(), o.getEmail(), o.isAdmin());
    }
}
