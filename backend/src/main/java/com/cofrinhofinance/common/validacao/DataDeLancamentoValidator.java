package com.cofrinhofinance.common.validacao;

import java.time.Clock;
import java.time.LocalDate;

import org.springframework.beans.factory.annotation.Autowired;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class DataDeLancamentoValidator implements ConstraintValidator<DataDeLancamento, LocalDate> {

    /** O relógio do app (fuso do usuário); fora do Spring, o do sistema. */
    @Autowired(required = false)
    private Clock clock;

    @Override
    public boolean isValid(LocalDate data, ConstraintValidatorContext ctx) {
        LocalDate hoje = LocalDate.now(clock != null ? clock : Clock.systemDefaultZone());
        String erro = erro(data, hoje);
        if (erro == null) {
            return true;
        }
        ctx.disableDefaultConstraintViolation();
        ctx.buildConstraintViolationWithTemplate(erro).addConstraintViolation();
        return false;
    }

    /** null = data aceita. */
    public static String erro(LocalDate data, LocalDate hoje) {
        if (data == null) {
            return null;
        }
        if (data.isBefore(Limites.DATA_MINIMA) || data.isAfter(Limites.dataMaxima(hoje))) {
            return Limites.msgData(hoje);
        }
        return null;
    }
}
