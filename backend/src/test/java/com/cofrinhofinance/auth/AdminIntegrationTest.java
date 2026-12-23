package com.cofrinhofinance.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.CaixaDeEmails;
import com.cofrinhofinance.TestAuth;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;
import com.jayway.jsonpath.JsonPath;

import jakarta.persistence.EntityManager;

/** Etapa 22: papel de admin, trava no backend, login recente, desativar e registro. */
@SpringBootTest(properties = {"app.cadastro=CONVITE", "app.google.client-id=teste.apps.googleusercontent.com"})
@ActiveProfiles("test")
@Import({TestcontainersConfig.class, GoogleDeMentira.Config.class})
@Transactional
class AdminIntegrationTest {

    /** Todas as rotas de admin e de convite (método, caminho, corpo). Rota nova: acrescente aqui. */
    static final List<String[]> ROTAS = List.of(
            new String[] {"GET", "/api/admin/convites", null},
            new String[] {"POST", "/api/admin/convites", "{}"},
            new String[] {"DELETE", "/api/admin/convites/1", null},
            new String[] {"GET", "/api/admin/cadastro", null},
            new String[] {"PUT", "/api/admin/cadastro", "{\"modo\":\"ABERTO\"}"},
            new String[] {"POST", "/api/admin/usuarios/1/desativar", null},
            new String[] {"POST", "/api/admin/usuarios/1/reativar", null},
            new String[] {"POST", "/api/admin/usuarios/1/reenviar-codigo", null},
            new String[] {"GET", "/api/admin/registro", null},
            new String[] {"GET", "/api/admin/metricas?periodo=1A", null},
            new String[] {"GET", "/api/admin/usuarios", null},
            new String[] {"POST", "/api/admin/reconfirmar", "{\"senha\":\"x\"}"},
            new String[] {"GET", "/api/admin/qualquer-rota-nova", null});

    @Autowired WebApplicationContext context;
    @Autowired OwnerRepository owners;
    @Autowired PasswordEncoder encoder;
    @Autowired JdbcTemplate jdbc;
    @Autowired EntityManager em;
    @Autowired CaixaDeEmails caixa;

    MockMvc anon;
    MockMvc admin;

    @BeforeEach
    void setUp() throws Exception {
        caixa.limpar();
        anon = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        admin = TestAuth.authenticatedMvc(context);
    }

    // ------------------------------------------------------------------ papel e trava

    @Test
    void meMostraOPapel() throws Exception {
        admin.perform(get("/api/auth/me")).andExpect(jsonPath("$.papel").value("ADMIN"))
                .andExpect(jsonPath("$.admin").value(true));
        TestAuth.novoUsuario(context, "comum@teste.local").perform(get("/api/auth/me"))
                .andExpect(jsonPath("$.papel").value("USER")).andExpect(jsonPath("$.admin").value(false));
    }

    @Test
    void usuarioComumLeva403EmTodaRotaDeAdminESemLogin401() throws Exception {
        MockMvc comum = TestAuth.novoUsuario(context, "comum@teste.local");
        for (String[] r : ROTAS) {
            comum.perform(req(r)).andExpect(status().isForbidden());
            anon.perform(req(r)).andExpect(status().isUnauthorized());
        }
        // nada mudou por tabela
        assertThat(jdbc.queryForObject("select count(*) from acao_admin", Integer.class)).isZero();
    }

    @Test
    void adminRebaixadoOuDesativadoPerdeOAcessoNaHora() throws Exception {
        admin.perform(get("/api/admin/registro")).andExpect(status().isOk());
        em.flush();
        jdbc.update("update owner set papel = 'USER' where email = ?", TestAuth.ADMIN_EMAIL);
        em.clear();
        admin.perform(get("/api/admin/registro")).andExpect(status().isForbidden());
    }

    @Test
    void nenhumaRotaDeAdminDevolveDadoFinanceiro() throws Exception {
        MockMvc comum = TestAuth.novoUsuario(context, "comum@teste.local");
        comum.perform(json(post("/api/accounts"),
                "{\"nome\":\"Conta secreta\",\"moeda\":\"BRL\",\"saldoInicial\":12345.67}"));
        for (String[] r : ROTAS) {
            if (!r[0].equals("GET")) {
                continue;
            }
            String corpo = admin.perform(req(r)).andReturn().getResponse().getContentAsString();
            assertThat(corpo).doesNotContain("Conta secreta", "12345", "saldo", "balance", "amount", "valor");
        }
    }

    // ------------------------------------------------------------------ login recente

    @Test
    void acaoSensivelDepoisDe15MinutosPedeASenhaDeNovo() throws Exception {
        envelhecerSessoes();
        admin.perform(json(post("/api/admin/convites"), "{}"))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.codigo").value("REAUTH"));
        admin.perform(json(put("/api/admin/cadastro"), "{\"modo\":\"FECHADO\"}"))
                .andExpect(jsonPath("$.codigo").value("REAUTH"));
        // ler continua livre
        admin.perform(get("/api/admin/convites")).andExpect(status().isOk());

        admin.perform(json(post("/api/admin/reconfirmar"), "{\"senha\":\"errada\"}"))
                .andExpect(status().isUnprocessableContent());
        admin.perform(json(post("/api/admin/reconfirmar"), "{\"senha\":\"%s\"}".formatted(TestAuth.ADMIN_PASSWORD)))
                .andExpect(status().isNoContent());
        admin.perform(json(post("/api/admin/convites"), "{}")).andExpect(status().isCreated());
    }

    @Test
    void reconfirmarPeloGoogle() throws Exception {
        em.flush();
        jdbc.update("update owner set google_sub = 'g-admin' where email = ?", TestAuth.ADMIN_EMAIL);
        em.clear();
        envelhecerSessoes();
        admin.perform(json(post("/api/admin/reconfirmar"),
                "{\"credencial\":\"%s\"}".formatted(GoogleDeMentira.credencial("g-outro", "x@y.z", true, "X"))))
                .andExpect(status().isUnprocessableContent());
        admin.perform(json(post("/api/admin/reconfirmar"),
                "{\"credencial\":\"%s\"}".formatted(GoogleDeMentira.credencial("g-admin", TestAuth.ADMIN_EMAIL, true, "A"))))
                .andExpect(status().isNoContent());
        admin.perform(json(put("/api/admin/cadastro"), "{\"modo\":\"FECHADO\"}")).andExpect(status().isOk());
    }

    // ------------------------------------------------------------------ modo de cadastro

    @Test
    void modoDeCadastroMudaNoAdminEOEnvViraSoOPadrao() throws Exception {
        admin.perform(get("/api/admin/cadastro"))
                .andExpect(jsonPath("$.modo").value("CONVITE")).andExpect(jsonPath("$.padrao").value("CONVITE"));
        admin.perform(json(put("/api/admin/cadastro"), "{\"modo\":\"FECHADO\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.modo").value("FECHADO"));
        anon.perform(get("/api/auth/cadastro")).andExpect(jsonPath("$.modo").value("FECHADO"));
        admin.perform(json(put("/api/admin/cadastro"), "{\"modo\":\"INVENTADO\"}")).andExpect(status().isBadRequest());
    }

    // ------------------------------------------------------------------ desativar

    @Test
    void contaDesativadaNaoEntraNemPeloGoogleEADesativacaoDerrubaAsSessoes() throws Exception {
        Owner o = new Owner("Dani", "dani@teste.local", encoder.encode("senha da dani 1"));
        o.confirmarEmail(java.time.Instant.now());
        o.ligarGoogle("g-dani");
        long id = owners.save(o).getId();
        String tokenDani = token(login("dani@teste.local", "senha da dani 1").andExpect(status().isOk()));

        admin.perform(post("/api/admin/usuarios/" + id + "/desativar")).andExpect(status().isNoContent());
        em.flush();
        em.clear();

        anon.perform(com(get("/api/auth/me"), tokenDani)).andExpect(status().isUnauthorized());
        login("dani@teste.local", "senha da dani 1").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value(AuthService.DESATIVADA));
        anon.perform(json(post("/api/auth/google"),
                "{\"credencial\":\"%s\"}".formatted(GoogleDeMentira.credencial("g-dani", "dani@teste.local", true, "Dani"))))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.detail").value(AuthService.DESATIVADA));
        // os dados ficam
        assertThat(owners.findById(id)).isPresent();

        admin.perform(post("/api/admin/usuarios/" + id + "/reativar")).andExpect(status().isNoContent());
        login("dani@teste.local", "senha da dani 1").andExpect(status().isOk());
    }

    @Test
    void adminNaoDesativaASiMesmaNemOutroAdmin() throws Exception {
        admin.perform(post("/api/admin/usuarios/" + TestAuth.adminId(context) + "/desativar"))
                .andExpect(status().isUnprocessableContent());
        admin.perform(post("/api/admin/usuarios/999999/desativar")).andExpect(status().isNotFound());
    }

    @Test
    void reenviaOCodigoSoParaQuemNaoConfirmou() throws Exception {
        long pendente = owners.save(new Owner("Edu", "edu@teste.local", encoder.encode("senha do edu 12"))).getId();
        admin.perform(post("/api/admin/usuarios/" + pendente + "/reenviar-codigo")).andExpect(status().isNoContent());
        assertThat(caixa.para("edu@teste.local")).hasSize(1);
        admin.perform(post("/api/admin/usuarios/" + TestAuth.adminId(context) + "/reenviar-codigo"))
                .andExpect(status().isUnprocessableContent());
    }

    // ------------------------------------------------------------------ registro

    @Test
    void todaAcaoDoAdminFicaNoRegistro() throws Exception {
        long id = JsonPath.<Number>read(admin.perform(json(post("/api/admin/convites"), "{\"email\":\"f@teste.local\"}"))
                .andReturn().getResponse().getContentAsString(), "$.id").longValue();
        admin.perform(delete("/api/admin/convites/" + id)).andExpect(status().isNoContent());
        admin.perform(json(put("/api/admin/cadastro"), "{\"modo\":\"ABERTO\"}")).andExpect(status().isOk());
        long u = owners.save(new Owner("Gil", "gil@teste.local", encoder.encode("senha do gil 12"))).getId();
        admin.perform(post("/api/admin/usuarios/" + u + "/reenviar-codigo")).andExpect(status().isNoContent());
        admin.perform(post("/api/admin/usuarios/" + u + "/desativar")).andExpect(status().isNoContent());
        admin.perform(post("/api/admin/usuarios/" + u + "/reativar")).andExpect(status().isNoContent());

        admin.perform(get("/api/admin/registro"))
                .andExpect(jsonPath("$.length()").value(6))
                .andExpect(jsonPath("$[*].acao").value(org.hamcrest.Matchers.containsInAnyOrder(
                        "CONVITE_CRIADO", "CONVITE_REVOGADO", "MODO_CADASTRO", "CODIGO_REENVIADO",
                        "USUARIO_DESATIVADO", "USUARIO_REATIVADO")))
                .andExpect(jsonPath("$[0].admin").value(owners.findById(TestAuth.adminId(context)).orElseThrow().getNome()))
                .andExpect(jsonPath("$[0].alvo").value("gil@teste.local"));
        // ação que falhou não entra
        admin.perform(post("/api/admin/usuarios/" + TestAuth.adminId(context) + "/desativar"));
        admin.perform(get("/api/admin/registro")).andExpect(jsonPath("$.length()").value(6));
    }

    // ------------------------------------------------------------------ apoio

    private void envelhecerSessoes() {
        em.flush();
        jdbc.update("update sessao set confirmada_em = now() - interval '16 minutes'");
        em.clear();
    }

    private static MockHttpServletRequestBuilder req(String[] r) {
        MockHttpServletRequestBuilder b = switch (r[0]) {
            case "GET" -> get(r[1]);
            case "POST" -> post(r[1]);
            case "PUT" -> put(r[1]);
            default -> delete(r[1]);
        };
        return r[2] == null ? b : json(b, r[2]);
    }

    private ResultActions login(String email, String senha) throws Exception {
        return anon.perform(json(post("/api/auth/login"), "{\"email\":\"%s\",\"senha\":\"%s\"}".formatted(email, senha)));
    }

    private static String token(ResultActions r) throws Exception {
        return JsonPath.read(r.andReturn().getResponse().getContentAsString(), "$.token");
    }

    private static MockHttpServletRequestBuilder com(MockHttpServletRequestBuilder req, String token) {
        return req.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
    }

    private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder req, String body) {
        return req.contentType(MediaType.APPLICATION_JSON).content(body);
    }
}
