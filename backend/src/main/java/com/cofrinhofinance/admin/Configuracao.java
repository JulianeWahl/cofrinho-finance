package com.cofrinhofinance.admin;

import java.time.Clock;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.config.AppProperties;
import com.cofrinhofinance.config.AppProperties.ModoCadastro;

/**
 * O modo de cadastro (ABERTO, CONVITE ou FECHADO) escolhido no Admin. Enquanto ninguém
 * escolheu, vale o CADASTRO do .env, que passa a ser só o padrão inicial.
 */
@Service
public class Configuracao {

    private final JdbcTemplate jdbc;
    private final AppProperties props;
    private final Clock clock;

    Configuracao(JdbcTemplate jdbc, AppProperties props, Clock clock) {
        this.jdbc = jdbc;
        this.props = props;
        this.clock = clock;
    }

    /** O modo que vale agora. */
    @Transactional(readOnly = true)
    public ModoCadastro modoCadastro() {
        String salvo = jdbc.query("SELECT modo_cadastro FROM configuracao WHERE id = 1",
                rs -> rs.next() ? rs.getString(1) : null);
        return salvo == null ? props.cadastro() : ModoCadastro.valueOf(salvo);
    }

    /** O CADASTRO do .env (o padrão inicial). */
    public ModoCadastro padrao() {
        return props.cadastro();
    }

    @Transactional
    public void mudarModoCadastro(ModoCadastro modo) {
        jdbc.update("UPDATE configuracao SET modo_cadastro = ?, atualizado_em = ? WHERE id = 1",
                modo.name(), java.sql.Timestamp.from(clock.instant()));
    }
}
