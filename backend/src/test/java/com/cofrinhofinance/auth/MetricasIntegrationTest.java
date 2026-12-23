package com.cofrinhofinance.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.TestAuth;
import com.cofrinhofinance.TestcontainersConfig;
import com.jayway.jsonpath.JsonPath;

import jakarta.persistence.EntityManager;

/** Etapa 22b: eventos gravados pelo banco, métricas agregadas e a lista de usuários. */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class MetricasIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate jdbc;
    @Autowired EntityManager em;
    @Autowired AcessoDiario acessos;

    MockMvc admin;

    @BeforeEach
    void setUp() throws Exception {
        acessos.esquecer();
        admin = TestAuth.authenticatedMvc(context);
    }

    @Test
    void osMarcosDoComecoDeUsoSaoGravadosUmaVezSo() throws Exception {
        MockMvc bia = TestAuth.novoUsuario(context, "bia-metricas@teste.local");
        long id = jdbc.queryForObject("select id from owner where email = 'bia-metricas@teste.local'", Long.class);
        assertThat(tipos(id)).containsExactlyInAnyOrder("CADASTRO", "EMAIL_CONFIRMADO", "LOGIN");

        long conta = id(bia, "/api/accounts", "{\"nome\": \"Conta\", \"moeda\": \"BRL\"}");
        id(bia, "/api/accounts", "{\"nome\": \"Outra\", \"moeda\": \"BRL\"}");
        long cat = jdbc.queryForObject("select min(id) from category where owner_id = ? and parent_id is not null",
                Long.class, id);
        for (int i = 0; i < 2; i++) {
            id(bia, "/api/transactions",
                    "{\"accountId\": %d, \"categoryId\": %d, \"valor\": 10, \"descricao\": \"x\"}".formatted(conta, cat));
        }
        em.flush();
        assertThat(tipos(id)).containsExactlyInAnyOrder("CADASTRO", "EMAIL_CONFIRMADO", "LOGIN",
                "PRIMEIRA_CONTA", "PRIMEIRO_LANCAMENTO");
        assertThat(jdbc.queryForObject("select detalhe from evento where owner_id = ? and tipo = 'CADASTRO'",
                String.class, id)).isEqualTo("EMAIL");
        // nenhum evento guarda valor nem descrição: só tipo, método e data
        assertThat(jdbc.queryForList("select column_name from information_schema.columns where table_name = 'evento'",
                String.class)).containsExactlyInAnyOrder("id", "owner_id", "tipo", "detalhe", "em");
        // e usar o app hoje conta como acesso
        assertThat(jdbc.queryForObject("select count(*) from acesso_diario where owner_id = ? and dia = current_date",
                Integer.class, id)).isEqualTo(1);
    }

    @Test
    void metricasSomamOQueAconteceuSemDadoFinanceiro() throws Exception {
        Map<String, Object> antes = painel("7D");
        TestAuth.novoUsuario(context, "caio-metricas@teste.local");
        em.flush();
        Map<String, Object> depois = painel("7D");

        assertThat(n(depois, "$.numeros.usuarios")).isEqualTo(n(antes, "$.numeros.usuarios") + 1);
        assertThat(n(depois, "$.numeros.novos7")).isEqualTo(n(antes, "$.numeros.novos7") + 1);
        assertThat(n(depois, "$.numeros.ativosHoje")).isGreaterThanOrEqualTo(1);
        assertThat(n(depois, "$.funil[0].pessoas")).isEqualTo(n(antes, "$.funil[0].pessoas") + 1);
        List<Object> dias = JsonPath.read(depois, "$.porDia");
        assertThat(dias).hasSize(7);
        assertThat(n(depois, "$.porDia[6].cadastros")).isEqualTo(n(antes, "$.porDia[6].cadastros") + 1);
        assertThat(n(depois, "$.porDia[6].cadastrosEmail")).isEqualTo(n(antes, "$.porDia[6].cadastrosEmail") + 1);
        assertThat(n(depois, "$.porDia[6].logins")).isEqualTo(n(antes, "$.porDia[6].logins") + 1);
        assertThat((List<?>) JsonPath.read(depois, "$.retencao")).hasSize(12);
        assertThat(n(depois, "$.emails.limite")).isEqualTo(300);

        assertThat((List<?>) JsonPath.read(painel("1A"), "$.porDia")).hasSize(365);
        assertThat((List<?>) JsonPath.read(painel("3M"), "$.porSemana")).hasSizeBetween(13, 14);
    }

    @Test
    void retencaoContaQuemVoltouDepoisDe7E30Dias() throws Exception {
        em.flush();
        LocalDate hoje = LocalDate.now();
        Long volta = novoAntigo("volta@teste.local", hoje.minusDays(40));
        Long some = novoAntigo("some@teste.local", hoje.minusDays(40));
        jdbc.update("insert into acesso_diario values (?, ?)", volta, java.sql.Date.valueOf(hoje.minusDays(40)));
        jdbc.update("insert into acesso_diario values (?, ?)", volta, java.sql.Date.valueOf(hoje.minusDays(5)));
        jdbc.update("insert into acesso_diario values (?, ?)", some, java.sql.Date.valueOf(hoje.minusDays(39)));

        Map<String, Object> p = painel("1M");
        List<Map<String, Object>> coortes = JsonPath.read(p, "$.retencao[?(@.cadastros > 0)]");
        Map<String, Object> c = coortes.getFirst();
        assertThat(c.get("cadastros")).isEqualTo(2);
        assertThat(c.get("elegiveis7")).isEqualTo(2);
        assertThat(c.get("voltaram7")).isEqualTo(1);
        assertThat(c.get("elegiveis30")).isEqualTo(2);
        assertThat(c.get("voltaram30")).isEqualTo(1);
    }

    @Test
    void listaDeUsuariosMostraMetodoStatusEUltimoAcesso() throws Exception {
        TestAuth.novoUsuario(context, "dani-lista@teste.local");
        jdbc.update("insert into owner (nome, email, criado_em, reserva_meta_meses) values ('Pend', 'pend@teste.local', now(), 6)");
        String corpo = admin.perform(get("/api/admin/usuarios")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        List<Map<String, Object>> dani = JsonPath.read(corpo, "$[?(@.email == 'dani-lista@teste.local')]");
        assertThat(dani.getFirst()).containsEntry("status", "ATIVO").containsEntry("metodo", "EMAIL")
                .containsEntry("papel", "USER").containsEntry("ultimoAcesso", LocalDate.now().toString());
        List<Map<String, Object>> pend = JsonPath.read(corpo, "$[?(@.email == 'pend@teste.local')]");
        assertThat(pend.getFirst()).containsEntry("status", "PENDENTE").containsEntry("ultimoAcesso", null);
        assertThat(corpo).doesNotContain("senha", "Hash", "telegram", "saldo", "valor");
    }

    // ------------------------------------------------------------------ apoio

    private Long novoAntigo(String email, LocalDate dia) {
        jdbc.update("insert into owner (nome, email, criado_em, reserva_meta_meses) values ('X', ?, ?, 6)",
                email, java.sql.Timestamp.valueOf(dia.atTime(12, 0)));
        return jdbc.queryForObject("select id from owner where email = ?", Long.class, email);
    }

    private List<String> tipos(long ownerId) {
        return jdbc.queryForList("select tipo from evento where owner_id = ?", String.class, ownerId);
    }

    private Map<String, Object> painel(String periodo) throws Exception {
        return JsonPath.read(admin.perform(get("/api/admin/metricas?periodo=" + periodo)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "$");
    }

    private static int n(Map<String, Object> m, String path) {
        return ((Number) JsonPath.read(m, path)).intValue();
    }

    private static long id(MockMvc mvc, String url, String body) throws Exception {
        return JsonPath.<Number>read(mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id").longValue();
    }
}
