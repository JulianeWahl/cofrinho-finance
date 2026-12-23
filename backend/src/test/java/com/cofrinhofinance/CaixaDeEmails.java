package com.cofrinhofinance;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import com.cofrinhofinance.email.Emails;

/** Nos testes, os e-mails ficam aqui em vez de sair por SMTP. */
public class CaixaDeEmails implements Emails {

    public record Email(String para, String assunto, String texto) {
    }

    private static final Pattern CODIGO = Pattern.compile("(?<!\\d)(\\d{6})(?!\\d)");

    private final List<Email> enviados = new CopyOnWriteArrayList<>();

    @Override
    public void enviar(String para, String assunto, String texto) {
        enviados.add(new Email(para, assunto, texto));
    }

    public List<Email> para(String email) {
        return enviados.stream().filter(e -> e.para().equalsIgnoreCase(email)).toList();
    }

    /** O código de 6 dígitos do último e-mail enviado para este endereço. */
    public String ultimoCodigo(String email) {
        List<Email> lista = para(email);
        if (lista.isEmpty()) {
            throw new AssertionError("Nenhum e-mail enviado para " + email);
        }
        Matcher m = CODIGO.matcher(lista.getLast().texto());
        if (!m.find()) {
            throw new AssertionError("E-mail sem código: " + lista.getLast().texto());
        }
        return m.group(1);
    }

    public void limpar() {
        enviados.clear();
    }
}
