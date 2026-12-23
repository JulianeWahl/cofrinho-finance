package com.cofrinhofinance.email;

import java.util.Properties;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.util.StringUtils;

import com.cofrinhofinance.config.AppProperties;

/**
 * Escolhe como os e-mails saem: por SMTP (MAIL_HOST preenchido) ou, sem SMTP,
 * só no log do backend, para dar para testar o cadastro em desenvolvimento.
 */
@Configuration(proxyBeanMethods = false)
class EmailConfig {

    private static final Logger log = LoggerFactory.getLogger(EmailConfig.class);

    static final String NOME_REMETENTE = "Cofrinho";

    @Bean
    Emails emails(AppProperties props, ContadorDeEmails contador) {
        AppProperties.Mail mail = props.mail();
        if (!mail.configurado()) {
            log.warn("MAIL_HOST não definido: os e-mails não serão enviados e os códigos aparecem neste log. "
                    + "Use assim só em desenvolvimento.");
            return (para, assunto, texto) -> {
                log.info("E-mail (não enviado) para {}: {}\n{}", Emails.mascarar(para), assunto, texto);
                contador.contar();
            };
        }

        JavaMailSenderImpl sender = new JavaMailSenderImpl();
        sender.setHost(mail.host());
        sender.setPort(mail.port());
        sender.setUsername(mail.username());
        sender.setPassword(mail.password());
        sender.setDefaultEncoding("UTF-8");
        Properties p = sender.getJavaMailProperties();
        p.put("mail.smtp.auth", String.valueOf(StringUtils.hasText(mail.username())));
        p.put("mail.smtp.starttls.enable", "true");
        p.put("mail.smtp.starttls.required", String.valueOf(mail.port() != 25));
        p.put("mail.smtp.connectiontimeout", "10000");
        p.put("mail.smtp.timeout", "10000");
        p.put("mail.smtp.writetimeout", "10000");
        String endereco = StringUtils.hasText(mail.from()) ? mail.from() : mail.username();
        // "Cofrinho <endereco>": é o nome que aparece na caixa de entrada
        String from = endereco.contains("<") ? endereco : NOME_REMETENTE + " <" + endereco + ">";
        log.info("E-mails saem por {}:{} como {}.", mail.host(), mail.port(), Emails.mascarar(endereco));

        // em outra thread: o tempo de envio não pode denunciar se o e-mail existe
        return (para, assunto, texto) -> Thread.ofVirtual().name("email").start(() -> {
            SimpleMailMessage m = new SimpleMailMessage();
            m.setFrom(from);
            m.setTo(para);
            m.setSubject(assunto);
            m.setText(texto);
            try {
                sender.send(m);
                contador.contar();
                log.info("E-mail \"{}\" enviado para {}.", assunto, Emails.mascarar(para));
            } catch (RuntimeException e) {
                log.error("Falha ao enviar o e-mail \"{}\" para {}: {}", assunto, Emails.mascarar(para), e.getMessage());
            }
        });
    }
}
