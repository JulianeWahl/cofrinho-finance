package com.cofrinhofinance.common.validacao;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

/** Data de lançamento (compra, cobrança, transferência): de 2000 até um ano à frente. Nula passa. */
@Documented
@Constraint(validatedBy = DataDeLancamentoValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.METHOD})
@Retention(RetentionPolicy.RUNTIME)
public @interface DataDeLancamento {

    String message() default "Escolha uma data entre 2000 e o ano que vem.";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
