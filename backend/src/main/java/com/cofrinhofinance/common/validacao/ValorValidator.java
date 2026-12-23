package com.cofrinhofinance.common.validacao;

import java.math.BigDecimal;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

/** Uma mensagem por problema, na ordem em que a pessoa resolveria. */
public class ValorValidator implements ConstraintValidator<Valor, BigDecimal> {

    private Valor.Sinal sinal;

    @Override
    public void initialize(Valor anotacao) {
        sinal = anotacao.sinal();
    }

    @Override
    public boolean isValid(BigDecimal v, ConstraintValidatorContext ctx) {
        String erro = erro(v, sinal);
        if (erro == null) {
            return true;
        }
        ctx.disableDefaultConstraintViolation();
        ctx.buildConstraintViolationWithTemplate(erro).addConstraintViolation();
        return false;
    }

    /** null = valor aceito. */
    public static String erro(BigDecimal v, Valor.Sinal sinal) {
        if (v == null) {
            return null;
        }
        if (sinal == Valor.Sinal.POSITIVO && v.signum() <= 0) {
            return Limites.MSG_VALOR_ZERO;
        }
        if (sinal == Valor.Sinal.ZERO_OU_MAIS && v.signum() < 0) {
            return Limites.MSG_VALOR_NEGATIVO;
        }
        if (v.stripTrailingZeros().scale() > 2) {
            return Limites.MSG_VALOR_CASAS;
        }
        if (v.abs().compareTo(Limites.VALOR_MAXIMO) > 0) {
            return Limites.MSG_VALOR_MAXIMO;
        }
        return null;
    }
}
