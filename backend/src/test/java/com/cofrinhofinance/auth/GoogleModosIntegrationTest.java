package com.cofrinhofinance.auth;

import static com.cofrinhofinance.auth.GoogleDeMentira.credencial;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.TestAuth;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.owner.OwnerRepository;

/** Entrar com Google nos modos CONVITE e FECHADO. */
class GoogleModosIntegrationTest {

    static ResultActions google(WebApplicationContext ctx, String credencial) throws Exception {
        MockMvc anon = MockMvcBuilders.webAppContextSetup(ctx).apply(springSecurity()).build();
        return anon.perform(post("/api/auth/google").contentType(MediaType.APPLICATION_JSON)
                .content("{\"credencial\": \"%s\"}".formatted(credencial)));
    }

    @Nested
    @SpringBootTest(properties = {"app.google.client-id=teste.apps.googleusercontent.com", "app.cadastro=CONVITE"})
    @ActiveProfiles("test")
    @Import({TestcontainersConfig.class, GoogleDeMentira.Config.class})
    @Transactional
    class Convite {

        @Autowired WebApplicationContext context;
        @Autowired OwnerRepository owners;
        @Autowired ConviteRepository convites;

        @Test
        void soCriaComConviteParaOEmail() throws Exception {
            google(context, credencial("c-1", "sem.convite@exemplo.com", true, "Sem"))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.containsString("não tem convite")));
            assertThat(owners.findByEmail("sem.convite@exemplo.com")).isEmpty();

            Instant agora = Instant.now();
            var c = convites.save(new com.cofrinhofinance.auth.Convite(Segredos.sha256("tok-1"), TestAuth.adminId(context),
                    "com.convite@exemplo.com", agora, agora.plus(Duration.ofDays(7))));
            google(context, credencial("c-2", "com.convite@exemplo.com", true, "Com")).andExpect(status().isOk());
            assertThat(convites.findById(c.getId()).orElseThrow().getUsadoEm()).isNotNull();
            // quem já tem conta entra, com ou sem convite
            google(context, credencial("c-3", TestAuth.ADMIN_EMAIL, true, "Admin")).andExpect(status().isOk());
        }
    }

    @Nested
    @SpringBootTest(properties = {"app.google.client-id=teste.apps.googleusercontent.com", "app.cadastro=FECHADO"})
    @ActiveProfiles("test")
    @Import({TestcontainersConfig.class, GoogleDeMentira.Config.class})
    @Transactional
    class Fechado {

        @Autowired WebApplicationContext context;
        @Autowired OwnerRepository owners;

        @Test
        void soEntraQuemJaTemConta() throws Exception {
            google(context, credencial("f-1", "ninguem@exemplo.com", true, "Ninguém"))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.detail").value(GoogleService.SEM_CONTA));
            assertThat(owners.findByEmail("ninguem@exemplo.com")).isEmpty();
            google(context, credencial("f-2", TestAuth.ADMIN_EMAIL, true, "Admin")).andExpect(status().isOk());
        }
    }

    @Nested
    @SpringBootTest
    @ActiveProfiles("test")
    @Import({TestcontainersConfig.class, GoogleDeMentira.Config.class})
    @Transactional
    class SemClientId {

        @Autowired WebApplicationContext context;

        @Test
        void semGoogleConfiguradoNaoEntraEOBotaoSome() throws Exception {
            google(context, credencial("s-1", TestAuth.ADMIN_EMAIL, true, "Admin")).andExpect(status().isUnprocessableContent());
            MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build()
                    .perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/auth/cadastro"))
                    .andExpect(jsonPath("$.googleClientId").doesNotExist());
        }
    }
}
