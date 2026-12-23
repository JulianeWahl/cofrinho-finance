package com.cofrinhofinance.auth;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.jayway.jsonpath.JsonPath;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;

@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class AuthIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired OwnerRepository owners;
    @Autowired PasswordEncoder encoder;
    @Autowired JwtEncoder jwtEncoder;

    MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void loginRetornaTokenQueDaAcessoAApi() throws Exception {
        String body = login("admin@teste.local", "senha-de-teste")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.expiresAt").exists())
                .andExpect(jsonPath("$.owner.email").value("admin@teste.local"))
                .andExpect(jsonPath("$.owner.senhaHash").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(body, "$.token");

        mvc.perform(get("/api/auth/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nome").value("Admin Teste"));
        mvc.perform(get("/api/accounts").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    void emailComMaiusculasEEspacosTambemFunciona() throws Exception {
        login("  ADMIN@teste.local ", "senha-de-teste").andExpect(status().isOk());
    }

    @Test
    void senhaErradaEEmailInexistenteDaoMesmaResposta() throws Exception {
        login("admin@teste.local", "errada")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("E-mail ou senha inválidos."));
        login("ninguem@teste.local", "qualquer")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("E-mail ou senha inválidos."));
    }

    @Test
    void bloqueiaAposMuitasFalhas() throws Exception {
        owners.save(new Owner("Alvo", "alvo@teste.local", encoder.encode("senha-certa")));
        for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES; i++) {
            login("alvo@teste.local", "chute-" + i).andExpect(status().isUnauthorized());
        }
        // nem a senha correta passa enquanto a janela de bloqueio durar
        login("alvo@teste.local", "senha-certa")
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists(HttpHeaders.RETRY_AFTER));
    }

    @Test
    void loginValidaCorpo() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rotasProtegidasExigemToken() throws Exception {
        mvc.perform(get("/api/accounts")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/transactions")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/categories")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void recusaTokenInvalidoExpiradoOuDeOutroEmissor() throws Exception {
        mvc.perform(get("/api/accounts").header(HttpHeaders.AUTHORIZATION, "Bearer nao.e.um.jwt"))
                .andExpect(status().isUnauthorized());

        Instant past = Instant.now().minusSeconds(7200);
        String expirado = token("cofrinho-finance", past, past.plusSeconds(60));
        mvc.perform(get("/api/accounts").header(HttpHeaders.AUTHORIZATION, "Bearer " + expirado))
                .andExpect(status().isUnauthorized());

        String outroEmissor = token("intruso", Instant.now(), Instant.now().plusSeconds(600));
        mvc.perform(get("/api/accounts").header(HttpHeaders.AUTHORIZATION, "Bearer " + outroEmissor))
                .andExpect(status().isUnauthorized());

        // assinatura e emissor certos, mas sem sessão (ou com uma sessão que não existe)
        String semSessao = token("cofrinho-finance", Instant.now(), Instant.now().plusSeconds(600));
        mvc.perform(get("/api/accounts").header(HttpHeaders.AUTHORIZATION, "Bearer " + semSessao))
                .andExpect(status().isUnauthorized());

        // assinado com outra chave
        String forjado = "eyJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJtb25leS1mbG93Iiwic3ViIjoiMSIsImV4cCI6NDEwMjQ0NDgwMH0."
                + "c2lnbmF0dXJhLWZhbHNhLWNvbS1jaGF2ZS1lcnJhZGEtMTIzNDU2";
        mvc.perform(get("/api/accounts").header(HttpHeaders.AUTHORIZATION, "Bearer " + forjado))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void healthEhPublico() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
    }

    @Test
    void corsSoParaOrigemDoFrontend() throws Exception {
        mvc.perform(options("/api/accounts")
                        .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS, containsString("Authorization")));

        // PATCH (ocultar transação, editar categoria) também precisa passar
        mvc.perform(options("/api/transactions/1/oculta")
                        .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "PATCH")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization, Content-Type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS, containsString("PATCH")));

        mvc.perform(options("/api/accounts")
                        .header(HttpHeaders.ORIGIN, "https://site-malicioso.example")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }

    private ResultActions login(String email, String senha) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\": \"%s\", \"senha\": \"%s\"}".formatted(email, senha)));
    }

    private String token(String issuer, Instant issuedAt, Instant expiresAt) {
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer).subject("1").issuedAt(issuedAt).expiresAt(expiresAt)
                .claims(c -> c.putAll(Map.of("email", "admin@teste.local")))
                .build();
        return jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }
}
