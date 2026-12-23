package com.cofrinhofinance.email;

/** Envia e-mails de texto. Quem chama não espera o envio terminar. */
public interface Emails {

    void enviar(String para, String assunto, String texto);

    /** "ana@exemplo.com" vira "a***@exemplo.com" (para logs). */
    static String mascarar(String email) {
        int arroba = email.indexOf('@');
        return arroba <= 1 ? "***" + email.substring(Math.max(arroba, 0)) : email.charAt(0) + "***" + email.substring(arroba);
    }
}
