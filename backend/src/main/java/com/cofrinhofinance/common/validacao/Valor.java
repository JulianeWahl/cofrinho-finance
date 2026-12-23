package com.cofrinhofinance.common.validacao;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

/**
 * Dinheiro: no máximo 2 casas decimais e até 999.999.999,99 (para mais ou para menos).
 * {@code sinal} diz se aceita zero ou negativo. Nulo passa (use @NotNull junto).
 */
@Documented
@Constraint(validatedBy = ValorValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.TYPE_USE,
        ElementType.METHOD})
@Retention(RetentionPolicy.RUNTIME)
public @interface Valor {

    enum Sinal { POSITIVO, ZERO_OU_MAIS, QUALQUER }

    Sinal sinal() default Sinal.POSITIVO;

    String message() default Limites.MSG_VALOR_ZERO;

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
