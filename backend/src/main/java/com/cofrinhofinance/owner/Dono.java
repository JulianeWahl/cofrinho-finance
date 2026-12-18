package com.cofrinhofinance.owner;

import java.util.Objects;

/**
 * Regras do dono (owner_id) gravado em cada dado. O dono vem sempre da conta (ou da
 * conexão bancária) a que o dado pertence, e nunca muda: mudar de dono seria levar o
 * dado para outra pessoa. O banco também barra isso (chaves "(x_id, owner_id)").
 */
public final class Dono {

    private Dono() {
    }

    /** Id do dono (sem carregar o usuário do banco); null se não houver dono. */
    public static Long id(Owner owner) {
        return owner == null ? null : owner.getId();
    }

    /** O dono que fica depois de ligar o dado a algo de {@code novo}: o mesmo de antes. */
    public static Long manter(Long atual, Long novo) {
        if (atual != null && novo != null && !Objects.equals(atual, novo)) {
            throw new IllegalStateException("Um dado não pode passar para outro usuário.");
        }
        return atual != null ? atual : novo;
    }
}
