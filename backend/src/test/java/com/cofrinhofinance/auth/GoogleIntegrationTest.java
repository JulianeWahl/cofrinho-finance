package com.cofrinhofinance.auth;

import static com.cofrinhofinance.auth.GoogleDeMentira.credencial;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.TestAuth;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.category.CategoryRepository;
import com.cofrinhofinance.owner.OwnerRepository;
import com.jayway.jsonpath.JsonPath;

/** Entrar com Google, CADASTRO=ABERTO (o padrão). */
@SpringBootTest(properties = "app.google.client-id=teste.apps.googleusercontent.com")
@ActiveProfiles("test")
@Import({TestcontainersConfig.class, GoogleDeMentira.Config.class})
@Transactional
class GoogleIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired OwnerRepository owners;
    @Autowired CategoryRepository categories;
    @Autowired PasswordEncoder encoder;

    MockMvc anon;

    @BeforeEach
    void setUp() {
        anon = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    ResultActions google(String credencial) throws Exception {
        return anon.perform(post("/api/auth/google").contentType(MediaType.APPLICATION_JSON)
                .content("{\"credencial\": \"%s\"}".formatted(credencial)));
    }

    @Test
    void modoMostraOClientIdEOPadraoEAberto() throws Exception {
        anon.perform(get("/api/auth/cadastro"))
                .andExpect(jsonPath("$.modo").value("ABERTO"))
                .andExpect(jsonPath("$.googleClientId").value("teste.apps.googleusercontent.com"));
    }

    @Test
    void primeiroAcessoCriaAContaJaConfirmadaVaziaEComTour() throws Exception {
        String body = google(credencial("g-1", "Nina.Demo@Exemplo.com", true, "Nina Demo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.owner.email").value("nina.demo@exemplo.com"))
                .andExpect(jsonPath("$.owner.nome").value("Nina Demo"))
                .andExpect(jsonPath("$.owner.temSenha").value(false))
                .andExpect(jsonPath("$.owner.google").value(true))
                .andExpect(jsonPath("$.owner.tourVisto").value(false))
                .andReturn().getResponse().getContentAsString();
        var o = owners.findByEmail("nina.demo@exemplo.com").orElseThrow();
        assertThat(o.isEmailConfirmado()).isTrue();
        assertThat(categories.existsByOwnerId(o.getId())).isTrue();

        // começa vazia: nenhuma conta
        MockMvc nina = logado(JsonPath.read(body, "$.token"));
        nina.perform(get("/api/accounts")).andExpect(jsonPath("$.length()").value(0));
        // o tour, visto uma vez, não volta
        nina.perform(put("/api/auth/me/tour")).andExpect(jsonPath("$.tourVisto").value(true));
        nina.perform(get("/api/auth/me")).andExpect(jsonPath("$.tourVisto").value(true));

        // segunda vez: a mesma conta, sem criar outra
        google(credencial("g-1", "nina.demo@exemplo.com", true, "Nina Demo")).andExpect(status().isOk());
        assertThat(owners.findAll().stream().filter(x -> x.getEmail().equals("nina.demo@exemplo.com")).count()).isEqualTo(1);

        // conta só do Google: login por senha responde como senha errada; trocar senha explica
        anon.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\": \"nina.demo@exemplo.com\", \"senha\": \"qualquer coisa\"}"))
                .andExpect(status().isUnauthorized());
        nina.perform(put("/api/auth/senha").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"senhaAtual\": \"x\", \"senhaNova\": \"uma senha nova boa 2026\"}"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.containsString("Esqueci a senha")));
    }

    @Test
    void senhaEGoogleComOMesmoEmailSaoAMesmaConta() throws Exception {
        TestAuth.novoUsuario(context, "bruno.demo@exemplo.com");
        long id = owners.findByEmail("bruno.demo@exemplo.com").orElseThrow().getId();
        google(credencial("g-2", "bruno.demo@exemplo.com", true, "Bruno"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.owner.id").value(id))
                .andExpect(jsonPath("$.owner.temSenha").value(true))
                .andExpect(jsonPath("$.owner.google").value(true));
        // a senha continua valendo
        anon.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\": \"bruno.demo@exemplo.com\", \"senha\": \"senha-do-bruno.demo@exemplo.com\"}"))
                .andExpect(status().isOk());
        // outra conta Google com o mesmo e-mail não entra nesta
        google(credencial("g-outro", "bruno.demo@exemplo.com", true, "Bruno")).andExpect(status().isForbidden());
    }

    @Test
    void emailNaoVerificadoPeloGoogleNaoLigaNemCria() throws Exception {
        TestAuth.novoUsuario(context, "carla.demo@exemplo.com");
        google(credencial("g-3", "carla.demo@exemplo.com", false, "Carla"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value(GoogleService.EMAIL_NAO_VERIFICADO));
        assertThat(owners.findByEmail("carla.demo@exemplo.com").orElseThrow().getGoogleSub()).isNull();
        google(credencial("g-4", "nova.demo@exemplo.com", false, "Nova")).andExpect(status().isUnprocessableContent());
        assertThat(owners.findByEmail("nova.demo@exemplo.com")).isEmpty();
        google("invalido").andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value(GoogleService.TOKEN_INVALIDO));
    }

    @Test
    void contaPreCadastradaSemConfirmarPerdeASenhaDeQuemCriou() throws Exception {
        // alguém cadastra o e-mail da Dora com uma senha que só essa pessoa sabe, e não confirma
        anon.perform(post("/api/auth/cadastro").contentType(MediaType.APPLICATION_JSON).content("""
                {"nome": "Impostor", "email": "dora.demo@exemplo.com", "senha": "senha do impostor 2026"}"""))
                .andExpect(status().isAccepted());
        assertThat(owners.findByEmail("dora.demo@exemplo.com").orElseThrow().isEmailConfirmado()).isFalse();

        // a Dora entra com o Google (e-mail verificado): a conta é dela, a senha do impostor some
        google(credencial("g-5", "dora.demo@exemplo.com", true, "Dora Demo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.owner.temSenha").value(false));
        var o = owners.findByEmail("dora.demo@exemplo.com").orElseThrow();
        assertThat(o.isEmailConfirmado()).isTrue();
        assertThat(o.getSenhaHash()).isNull();
        anon.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\": \"dora.demo@exemplo.com\", \"senha\": \"senha do impostor 2026\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void ipFalsificadoNoCabecalhoNaoBurlaOLimite() throws Exception {
        // 20 senhas erradas do mesmo IP, cada uma com um X-Forwarded-For diferente e outro e-mail
        for (int i = 0; i < LoginAttemptLimiter.MAX_POR_IP; i++) {
            final int n = i;
            anon.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                            .with(r -> { r.setRemoteAddr("198.51.100.7"); return r; })
                            .header("X-Forwarded-For", "6.6.6." + n)
                            .content("{\"email\": \"alvo%d@exemplo.com\", \"senha\": \"errada\"}".formatted(n)))
                    .andExpect(status().isUnauthorized());
        }
        // a 21ª, com mais um IP inventado, continua bloqueada: o cabeçalho de quem não é proxy não vale
        anon.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .with(r -> { r.setRemoteAddr("198.51.100.7"); return r; })
                        .header("X-Forwarded-For", "9.9.9.9")
                        .content("{\"email\": \"outro@exemplo.com\", \"senha\": \"errada\"}"))
                .andExpect(status().isTooManyRequests());
        // o Google também respeita o bloqueio do IP
        anon.perform(post("/api/auth/google").contentType(MediaType.APPLICATION_JSON)
                        .with(r -> { r.setRemoteAddr("198.51.100.7"); return r; })
                        .header("X-Forwarded-For", "9.9.9.8")
                        .content("{\"credencial\": \"%s\"}".formatted(credencial("g-9", "eva@exemplo.com", true, "Eva"))))
                .andExpect(status().isTooManyRequests());
        // outro IP de verdade segue entrando
        anon.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .with(r -> { r.setRemoteAddr("198.51.100.8"); return r; })
                        .content("{\"email\": \"%s\", \"senha\": \"%s\"}".formatted(TestAuth.ADMIN_EMAIL, TestAuth.ADMIN_PASSWORD)))
                .andExpect(status().isOk());
    }

    @Test
    void pedidosQueMandamEmailTemLimitePorIp() throws Exception {
        for (int i = 0; i < LoginAttemptLimiter.MAX_PEDIDOS_POR_IP; i++) {
            final int n = i;
            anon.perform(post("/api/auth/esqueci-senha").contentType(MediaType.APPLICATION_JSON)
                            .with(r -> { r.setRemoteAddr("198.51.100.20"); return r; })
                            .content("{\"email\": \"x%d@exemplo.com\"}".formatted(n)))
                    .andExpect(status().isAccepted());
        }
        anon.perform(post("/api/auth/cadastro").contentType(MediaType.APPLICATION_JSON)
                        .with(r -> { r.setRemoteAddr("198.51.100.20"); return r; })
                        .content("{\"nome\": \"Fred\", \"email\": \"fred@exemplo.com\", \"senha\": \"uma senha boa 2026\"}"))
                .andExpect(status().isTooManyRequests());
    }

    private MockMvc logado(String token) {
        return MockMvcBuilders.webAppContextSetup(context).apply(springSecurity())
                .defaultRequest(get("/").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).build();
    }
}
