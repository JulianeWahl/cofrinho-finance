package com.cofrinhofinance.owner;

import java.time.Instant;
import java.util.concurrent.ThreadLocalRandom;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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

    /** Null numa conta só do Google (ainda sem senha). */
    @Column(name = "senha_hash", length = 100)
    private String senhaHash;

    /** A conta Google ligada (claim "sub" do token), se houver. */
    @Column(name = "google_sub")
    private String googleSub;

    /** Quando viu ou pulou o tour de boas-vindas; null = ainda mostra. */
    @Column(name = "tour_visto_em")
    private Instant tourVistoEm;

    @Column(name = "telegram_chat_id")
    private Long telegramChatId;

    /** USER ou ADMIN. O primeiro usuário (o do .env) é ADMIN; nenhum e-mail fica no código. */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 5)
    private Papel papel = Papel.USER;

    /** Conta desativada pelo admin: não entra mais; os dados ficam. */
    @Column(name = "desativado_em")
    private Instant desativadoEm;

    /** Null enquanto a pessoa não digitou o código enviado ao e-mail: sem isso, não entra. */
    @Column(name = "email_confirmado_em")
    private Instant emailConfirmadoEm;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm = Instant.now();

    /** Quantos meses de gastos a reserva de emergência deveria cobrir. */
    @Column(name = "reserva_meta_meses", nullable = false)
    private short reservaMetaMeses = 6;

    /** Quantos avatares de gatinho existem (1 a AVATARES). */
    public static final int AVATARES = 10;

    /** O gatinho escolhido (1 a 10); nasce sorteado. */
    @Column(nullable = false)
    private short avatar = (short) ThreadLocalRandom.current().nextInt(1, AVATARES + 1);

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
    public boolean isAdmin() { return papel == Papel.ADMIN; }
    public Papel getPapel() { return papel; }
    public boolean isDesativado() { return desativadoEm != null; }
    public Instant getDesativadoEm() { return desativadoEm; }
    public int getReservaMetaMeses() { return reservaMetaMeses; }
    public void setReservaMetaMeses(int meses) { this.reservaMetaMeses = (short) meses; }
    public Instant getEmailConfirmadoEm() { return emailConfirmadoEm; }
    public boolean isEmailConfirmado() { return emailConfirmadoEm != null; }
    public Instant getCriadoEm() { return criadoEm; }
    public String getGoogleSub() { return googleSub; }
    public boolean temSenha() { return senhaHash != null; }
    public boolean isTourVisto() { return tourVistoEm != null; }
    public int getAvatar() { return avatar; }

    public void setNome(String nome) { this.nome = nome; }
    public void setSenhaHash(String senhaHash) { this.senhaHash = senhaHash; }
    public void setTelegramChatId(Long telegramChatId) { this.telegramChatId = telegramChatId; }
    public void setPapel(Papel papel) { this.papel = papel; }

    public void desativar(Instant quando) {
        if (desativadoEm == null) {
            desativadoEm = quando;
        }
    }

    public void reativar() { desativadoEm = null; }

    public void setAvatar(int avatar) {
        if (avatar < 1 || avatar > AVATARES) {
            throw new IllegalArgumentException("avatar fora de 1.." + AVATARES);
        }
        this.avatar = (short) avatar;
    }

    public void ligarGoogle(String sub) { this.googleSub = sub; }

    public void verTour(Instant quando) {
        if (tourVistoEm == null) {
            tourVistoEm = quando;
        }
    }

    /** Só a primeira confirmação conta. */
    public void confirmarEmail(Instant quando) {
        if (emailConfirmadoEm == null) {
            emailConfirmadoEm = quando;
        }
    }
}
