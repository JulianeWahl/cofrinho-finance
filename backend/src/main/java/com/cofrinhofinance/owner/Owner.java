package com.cofrinhofinance.owner;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "owner")
public class Owner {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String nome;

    @Column(nullable = false)
    private String email;

    @Column(name = "senha_hash", nullable = false, length = 100)
    private String senhaHash;

    @Column(name = "telegram_chat_id")
    private Long telegramChatId;

    /** Pode gerar convites de cadastro. O primeiro usuário (o do .env) é admin. */
    @Column(nullable = false)
    private boolean admin;

    /** Null enquanto a pessoa não digitou o código enviado ao e-mail: sem isso, não entra. */
    @Column(name = "email_confirmado_em")
    private Instant emailConfirmadoEm;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm = Instant.now();

    /** Quantos meses de gastos a reserva de emergência deveria cobrir. */
    @Column(name = "reserva_meta_meses", nullable = false)
    private short reservaMetaMeses = 6;

    protected Owner() {
    }

    public Owner(String nome, String email, String senhaHash) {
        this.nome = nome;
        this.email = email;
        this.senhaHash = senhaHash;
    }

    public Long getId() { return id; }
    public String getNome() { return nome; }
    public String getEmail() { return email; }
    public String getSenhaHash() { return senhaHash; }
    public Long getTelegramChatId() { return telegramChatId; }
    public boolean isAdmin() { return admin; }
    public int getReservaMetaMeses() { return reservaMetaMeses; }
    public void setReservaMetaMeses(int meses) { this.reservaMetaMeses = (short) meses; }
    public Instant getEmailConfirmadoEm() { return emailConfirmadoEm; }
    public boolean isEmailConfirmado() { return emailConfirmadoEm != null; }
    public Instant getCriadoEm() { return criadoEm; }

    public void setNome(String nome) { this.nome = nome; }
    public void setSenhaHash(String senhaHash) { this.senhaHash = senhaHash; }
    public void setTelegramChatId(Long telegramChatId) { this.telegramChatId = telegramChatId; }
    public void setAdmin(boolean admin) { this.admin = admin; }

    /** Só a primeira confirmação conta. */
    public void confirmarEmail(Instant quando) {
        if (emailConfirmadoEm == null) {
            emailConfirmadoEm = quando;
        }
    }
}
