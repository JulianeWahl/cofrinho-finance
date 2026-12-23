package com.cofrinhofinance.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.HashSet;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.jayway.jsonpath.JsonPath;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;

/** Avatar de gatinho: nasce sorteado (1 a 10), troca pelo /me/avatar, fora da faixa é 400. */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class AvatarIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired OwnerRepository owners;
    @Autowired JdbcTemplate jdbc;

    MockMvc mvc;
    String token;

    @BeforeEach
    void setUp() throws Exception {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@teste.local\",\"senha\":\"senha-de-teste\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        token = "Bearer " + JsonPath.read(body, "$.token");
    }

    @Test
    void usuarioNovoNasceComUmGatinhoSorteadoEntre1e10() {
        Set<Integer> vistos = new HashSet<>();
        for (int i = 0; i < 200; i++) {
            int a = new Owner("Sorteio", "s" + i + "@teste.local", "x").getAvatar();
            assertThat(a).isBetween(1, 10);
            vistos.add(a);
        }
        assertThat(vistos).hasSizeGreaterThan(5); // sorteado de verdade, não sempre o mesmo
        Owner salvo = owners.saveAndFlush(new Owner("Nova", "nova-avatar@teste.local", "x"));
        assertThat(jdbc.queryForObject("SELECT avatar FROM owner WHERE id = ?", Integer.class, salvo.getId()))
                .isBetween(1, 10);
    }

    @Test
    void quemJaExistiaGanhouUmGatinhoPeloDefaultDaMigracao() {
        // inserido direto no banco, sem passar pelo construtor (como as linhas antigas da V16)
        jdbc.update("INSERT INTO owner (nome, email, papel, criado_em, reserva_meta_meses) "
                + "VALUES ('Antiga', 'antiga-avatar@teste.local', 'USER', now(), 6)");
        Integer a = jdbc.queryForObject("SELECT avatar FROM owner WHERE email = 'antiga-avatar@teste.local'", Integer.class);
        assertThat(a).isBetween(1, 10);
    }

    @Test
    void trocaOAvatarEOMeDevolve() throws Exception {
        mvc.perform(get("/api/auth/me").header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(jsonPath("$.avatar").isNumber());
        mvc.perform(put("/api/auth/me/avatar").header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"avatar\":7}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatar").value(7));
        mvc.perform(get("/api/auth/me").header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(jsonPath("$.avatar").value(7));
    }

    @Test
    void avatarForaDe1a10ESemValorDao400() throws Exception {
        for (String corpo : new String[] {"{\"avatar\":0}", "{\"avatar\":11}", "{}", "{\"avatar\":\"gato\"}"}) {
            mvc.perform(put("/api/auth/me/avatar").header(HttpHeaders.AUTHORIZATION, token)
                            .contentType(MediaType.APPLICATION_JSON).content(corpo))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(put("/api/auth/me/avatar").header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"avatar\":11}"))
                .andExpect(jsonPath("$.errors.avatar").value("Escolha um dos 10 gatinhos."));
    }

    @Test
    void semLoginNaoTroca() throws Exception {
        mvc.perform(put("/api/auth/me/avatar").contentType(MediaType.APPLICATION_JSON).content("{\"avatar\":3}"))
                .andExpect(status().isUnauthorized());
    }
}
