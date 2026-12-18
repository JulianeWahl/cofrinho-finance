package com.cofrinhofinance.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.CaixaDeEmails;
import com.cofrinhofinance.TestcontainersConfig;

/** CADASTRO=FECHADO. */
@SpringBootTest(properties = "app.cadastro=FECHADO")
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class CadastroFechadoIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired CaixaDeEmails caixa;

    @Test
    void cadastro() throws Exception {
        MockMvc anon = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        anon.perform(get("/api/auth/cadastro")).andExpect(jsonPath("$.modo").value("FECHADO"));
        var r = anon.perform(post("/api/auth/cadastro").contentType(MediaType.APPLICATION_JSON).content("""
                {"nome": "Nina", "email": "nina@teste.local", "senha": "uma senha boa 2026"}"""));
        r.andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("O cadastro está fechado neste cofrinho."));
        assertThat(caixa.para("nina@teste.local")).isEmpty();
    }
}
