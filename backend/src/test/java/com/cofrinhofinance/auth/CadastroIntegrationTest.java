package com.cofrinhofinance.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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
import org.springframework.jdbc.core.JdbcTemplate;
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
import com.jayway.jsonpath.JsonPath;

import jakarta.persistence.EntityManager;

/** Cadastro com convite (o padrão), códigos por e-mail, senhas e sessões. */
@SpringBootTest(properties = "app.cadastro=CONVITE")
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class CadastroIntegrationTest {

    static final String SENHA = "uma senha boa 2026";

    @Autowired WebApplicationContext context;
    @Autowired CaixaDeEmails caixa;
    @Autowired JdbcTemplate jdbc;
    @Autowired EntityManager em;

    MockMvc anon;
    MockMvc admin;

    @BeforeEach
    void setUp() throws Exception {
        caixa.limpar();
        anon = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        admin = TestAuth.authenticatedMvc(context);
    }

    // ------------------------------------------------------------------ cadastro com convite

    @Test
    void comConviteCriaAContaConfirmaOEmailEJaEntra() throws Exception {
        anon.perform(get("/api/auth/cadastro")).andExpect(jsonPath("$.modo").value("CONVITE"));
        String convite = convite(null);
        anon.perform(get("/api/convites/" + convite)).andExpect(status().isOk());

        cadastrar("Bia", "bia@teste.local", SENHA, convite)
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.mensagem").value(CadastroService.ENVIADO_SE_PUDER));
        assertThat(caixa.para("bia@teste.local")).hasSize(1);
        assertThat(caixa.para("bia@teste.local").getFirst().texto()).contains("Olá, Bia!", "10 minutos");

        // sem confirmar não entra, mesmo com a senha certa (e ganha um código novo... depois de 1 min)
        login("bia@teste.local", SENHA).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.codigo").value("EMAIL_NAO_CONFIRMADO"));

        confirmar("bia@teste.local", "000000".equals(caixa.ultimoCodigo("bia@teste.local")) ? "111111" : "000000")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value(CadastroService.CODIGO_INVALIDO));
        String token = token(confirmar("bia@teste.local", caixa.ultimoCodigo("bia@teste.local"))
                .andExpect(status().isOk()));

        anon.perform(com(get("/api/auth/me"), token))
                .andExpect(jsonPath("$.nome").value("Bia")).andExpect(jsonPath("$.admin").value(false));
        // ganhou as categorias padrão, sem nada da admin
        anon.perform(com(get("/api/categories"), token)).andExpect(jsonPath("$.length()").value(17));
        anon.perform(com(get("/api/accounts"), token)).andExpect(jsonPath("$.length()").value(0));
        login("bia@teste.local", SENHA).andExpect(status().isOk());

        // o convite foi usado: não vale de novo e aparece como usado
        anon.perform(get("/api/convites/" + convite)).andExpect(status().isNotFound());
        cadastrar("Outra", "outra-bia@teste.local", SENHA, convite).andExpect(status().isUnprocessableContent());
        admin.perform(get("/api/admin/convites"))
                .andExpect(jsonPath("$[0].situacao").value("USADO"))
                .andExpect(jsonPath("$[0].usadoPor").value("Bia"));
    }

    @Test
    void semConviteValidoNaoCria() throws Exception {
        cadastrar("Sem", "sem@teste.local", SENHA, null).andExpect(status().isUnprocessableContent());
        cadastrar("Sem", "sem@teste.local", SENHA, "inventado").andExpect(status().isUnprocessableContent());

        String soParaCarla = convite("carla@teste.local");
        cadastrar("Sem", "sem@teste.local", SENHA, soParaCarla)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value("Este convite é para outro e-mail."));
        cadastrar("Carla", "CARLA@teste.local", SENHA, soParaCarla).andExpect(status().isAccepted());

        String vencido = convite(null);
        em.flush();
        jdbc.update("update convite set expira_em = now() - interval '1 minute' where usado_em is null");
        em.clear();
        cadastrar("Sem", "sem@teste.local", SENHA, vencido).andExpect(status().isUnprocessableContent());
        assertThat(caixa.para("sem@teste.local")).isEmpty();
    }

    @Test
    void soAdminCuidaDosConvites() throws Exception {
        MockMvc b = TestAuth.novoUsuario(context, "nao-admin@teste.local");
        b.perform(json(post("/api/admin/convites"), "{}")).andExpect(status().isForbidden());
        b.perform(get("/api/admin/convites")).andExpect(status().isForbidden());

        long id = JsonPath.<Number>read(admin.perform(json(post("/api/admin/convites"), "{}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.link").value(org.hamcrest.Matchers.startsWith("http://localhost:5173/cadastro?convite=")))
                .andReturn().getResponse().getContentAsString(), "$.id").longValue();
        b.perform(delete("/api/admin/convites/" + id)).andExpect(status().isForbidden());
        admin.perform(delete("/api/admin/convites/" + id)).andExpect(status().isNoContent());
        admin.perform(get("/api/admin/convites")).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void emailJaCadastradoRecebeAMesmaRespostaENadaMuda() throws Exception {
        String convite = convite(null);
        cadastrar("Intruso", TestAuth.ADMIN_EMAIL, "outra senha qualquer", convite)
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.mensagem").value(CadastroService.ENVIADO_SE_PUDER));

        assertThat(caixa.para(TestAuth.ADMIN_EMAIL)).isEmpty();
        login(TestAuth.ADMIN_EMAIL, TestAuth.ADMIN_PASSWORD).andExpect(status().isOk());
        login(TestAuth.ADMIN_EMAIL, "outra senha qualquer").andExpect(status().isUnauthorized());
        anon.perform(get("/api/convites/" + convite)).andExpect(status().isOk()); // não foi gasto
    }

    @Test
    void cadastroPendenteNaoTemASenhaTrocadaPorOutroCadastro() throws Exception {
        cadastrar("Dani", "dani@teste.local", SENHA, convite(null)).andExpect(status().isAccepted());
        cadastrar("Golpe", "dani@teste.local", "senha do golpista 1", convite(null)).andExpect(status().isAccepted());

        String codigo = caixa.ultimoCodigo("dani@teste.local");
        confirmar("dani@teste.local", codigo).andExpect(status().isOk())
                .andExpect(jsonPath("$.owner.nome").value("Dani"));
        login("dani@teste.local", "senha do golpista 1").andExpect(status().isUnauthorized());
        login("dani@teste.local", SENHA).andExpect(status().isOk());
    }

    @Test
    void senhaFracaOuCurtaERecusada() throws Exception {
        String convite = convite(null);
        cadastrar("Edu", "edu@teste.local", "curta", convite)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value("A senha precisa ter pelo menos 8 caracteres."));
        for (String fraca : new String[] {"12345678", "Password1", "aaaaaaaa", "edu@teste.local", "qwerty123"}) {
            cadastrar("Edu", "edu@teste.local", fraca, convite).andExpect(status().isUnprocessableContent());
        }
        // senha nova: até 64 caracteres (mensagem ao lado do campo)
        cadastrar("Edu", "edu@teste.local", "x".repeat(65), convite).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.senha").value("A senha pode ter até 64 caracteres."));
        assertThat(caixa.para("edu@teste.local")).isEmpty();
    }

    // ------------------------------------------------------------------ códigos

    @Test
    void codigoVenceEmDezMinutos() throws Exception {
        cadastrar("Fer", "fer@teste.local", SENHA, convite(null));
        String codigo = caixa.ultimoCodigo("fer@teste.local");
        envelhecerCodigos("expira_em", 11);
        confirmar("fer@teste.local", codigo).andExpect(status().isUnprocessableContent());
    }

    @Test
    void codigoValeUmaVezSo() throws Exception {
        cadastrar("Gabi", "gabi@teste.local", SENHA, convite(null));
        String codigo = caixa.ultimoCodigo("gabi@teste.local");
        confirmar("gabi@teste.local", codigo).andExpect(status().isOk());
        confirmar("gabi@teste.local", codigo).andExpect(status().isUnprocessableContent());
    }

    @Test
    void depoisDeCincoErrosNemOCodigoCertoPassa() throws Exception {
        cadastrar("Hugo", "hugo@teste.local", SENHA, convite(null));
        String certo = caixa.ultimoCodigo("hugo@teste.local");
        String errado = certo.equals("123456") ? "654321" : "123456";
        for (int i = 0; i < Codigos.MAX_TENTATIVAS; i++) {
            confirmar("hugo@teste.local", errado).andExpect(status().isUnprocessableContent());
        }
        confirmar("hugo@teste.local", certo).andExpect(status().isUnprocessableContent());
        assertThat(jdbc.queryForObject("select max(tentativas) from codigo_email c join owner o on o.id = c.owner_id"
                + " where o.email = 'hugo@teste.local'", Integer.class)).isEqualTo(Codigos.MAX_TENTATIVAS);
    }

    @Test
    void reenvioEsperaUmMinutoEOCodigoNovoAnulaOAntigo() throws Exception {
        cadastrar("Iris", "iris@teste.local", SENHA, convite(null));
        String primeiro = caixa.ultimoCodigo("iris@teste.local");

        reenviar("iris@teste.local").andExpect(status().isAccepted())
                .andExpect(jsonPath("$.mensagem").value(CadastroService.ENVIADO_SE_EXISTIR));
        assertThat(caixa.para("iris@teste.local")).hasSize(1); // cedo demais: nada sai

        envelhecerCodigos("criado_em", 2);
        reenviar("iris@teste.local").andExpect(status().isAccepted());
        assertThat(caixa.para("iris@teste.local")).hasSize(2);
        String segundo = caixa.ultimoCodigo("iris@teste.local");

        if (!segundo.equals(primeiro)) {
            confirmar("iris@teste.local", primeiro).andExpect(status().isUnprocessableContent());
        }
        confirmar("iris@teste.local", segundo).andExpect(status().isOk());
    }

    @Test
    void noMaximoCincoCodigosPorHora() throws Exception {
        cadastrar("Juca", "juca@teste.local", SENHA, convite(null));
        for (int i = 0; i < 6; i++) {
            envelhecerCodigos("criado_em", 2);
            reenviar("juca@teste.local").andExpect(status().isAccepted());
        }
        // 1 do cadastro + 4 reenvios; envelhecer 2 min por vez deixa todos dentro da mesma hora
        assertThat(caixa.para("juca@teste.local")).hasSize(Codigos.MAX_POR_HORA);
    }

    @Test
    void emailQueNaoExisteTemAMesmaResposta() throws Exception {
        String existe = esqueci(TestAuth.ADMIN_EMAIL).andExpect(status().isAccepted())
                .andReturn().getResponse().getContentAsString();
        String naoExiste = esqueci("ninguem-aqui@teste.local").andExpect(status().isAccepted())
                .andReturn().getResponse().getContentAsString();
        assertThat(naoExiste).isEqualTo(existe);
        assertThat(reenviar("ninguem-aqui@teste.local").andReturn().getResponse().getContentAsString())
                .isEqualTo(existe);
        assertThat(caixa.para("ninguem-aqui@teste.local")).isEmpty();
        assertThat(caixa.para(TestAuth.ADMIN_EMAIL)).hasSize(1);

        redefinir("ninguem-aqui@teste.local", "123456", SENHA)
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value(CadastroService.CODIGO_INVALIDO));
    }

    // ------------------------------------------------------------------ senhas e sessões

    @Test
    void esqueciASenhaTrocaASenhaEDerrubaTodasAsSessoes() throws Exception {
        MockMvc lu = TestAuth.novoUsuario(context, "lu@teste.local");
        lu.perform(get("/api/auth/me")).andExpect(status().isOk());

        esqueci("lu@teste.local");
        String codigo = caixa.ultimoCodigo("lu@teste.local");
        assertThat(caixa.para("lu@teste.local").getLast().assunto()).contains("senha nova");
        redefinir("lu@teste.local", codigo, "fraca").andExpect(status().isUnprocessableContent());
        redefinir("lu@teste.local", codigo, SENHA).andExpect(status().isOk());

        lu.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
        login("lu@teste.local", "senha-do-lu@teste.local").andExpect(status().isUnauthorized());
        login("lu@teste.local", SENHA).andExpect(status().isOk());
        redefinir("lu@teste.local", codigo, "outra senha boa 99").andExpect(status().isUnprocessableContent());
    }

    @Test
    void trocarASenhaPedeAAtualEDerrubaSoOsOutrosAparelhos() throws Exception {
        MockMvc celular = TestAuth.novoUsuario(context, "mel@teste.local");
        String notebook = token(login("mel@teste.local", "senha-do-mel@teste.local").andExpect(status().isOk()));

        celular.perform(json(put("/api/auth/senha"), """
                {"senhaAtual": "errada", "senhaNova": "%s"}""".formatted(SENHA)))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value("A senha atual não confere."));
        anon.perform(com(get("/api/auth/me"), notebook)).andExpect(status().isOk());

        celular.perform(json(put("/api/auth/senha"), """
                {"senhaAtual": "senha-do-mel@teste.local", "senhaNova": "%s"}""".formatted(SENHA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mensagem").value("Senha trocada. O outro aparelho conectado foi desconectado."));

        celular.perform(get("/api/auth/me")).andExpect(status().isOk());
        anon.perform(com(get("/api/auth/me"), notebook)).andExpect(status().isUnauthorized());
        login("mel@teste.local", SENHA).andExpect(status().isOk());
    }

    @Test
    void sairEncerraASessaoNaHora() throws Exception {
        String token = token(login(TestAuth.ADMIN_EMAIL, TestAuth.ADMIN_PASSWORD));
        anon.perform(com(get("/api/accounts"), token)).andExpect(status().isOk());
        anon.perform(com(post("/api/auth/logout"), token)).andExpect(status().isNoContent());
        anon.perform(com(get("/api/accounts"), token)).andExpect(status().isUnauthorized());
        admin.perform(get("/api/accounts")).andExpect(status().isOk()); // a outra sessão continua
    }

    // ------------------------------------------------------------------ apoio

    private String convite(String email) throws Exception {
        String link = JsonPath.read(admin.perform(json(post("/api/admin/convites"),
                        email == null ? "{}" : "{\"email\": \"%s\"}".formatted(email)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.link");
        return link.substring(link.indexOf("convite=") + "convite=".length());
    }

    /** Joga a coluna de todos os códigos alguns minutos para trás (simula o tempo passando). */
    private void envelhecerCodigos(String coluna, int minutos) {
        em.flush();
        jdbc.update("update codigo_email set " + coluna + " = " + coluna + " - make_interval(mins => ?)", minutos);
        em.clear();
    }

    private ResultActions cadastrar(String nome, String email, String senha, String convite) throws Exception {
        return anon.perform(json(post("/api/auth/cadastro"), """
                {"nome": "%s", "email": "%s", "senha": "%s", "convite": %s}"""
                .formatted(nome, email, senha, convite == null ? "null" : "\"" + convite + "\"")));
    }

    private ResultActions confirmar(String email, String codigo) throws Exception {
        return anon.perform(json(post("/api/auth/confirmar-email"), """
                {"email": "%s", "codigo": "%s"}""".formatted(email, codigo)));
    }

    private ResultActions reenviar(String email) throws Exception {
        return anon.perform(json(post("/api/auth/reenviar-codigo"), "{\"email\": \"%s\"}".formatted(email)));
    }

    private ResultActions esqueci(String email) throws Exception {
        return anon.perform(json(post("/api/auth/esqueci-senha"), "{\"email\": \"%s\"}".formatted(email)));
    }

    private ResultActions redefinir(String email, String codigo, String senha) throws Exception {
        return anon.perform(json(post("/api/auth/redefinir-senha"), """
                {"email": "%s", "codigo": "%s", "senha": "%s"}""".formatted(email, codigo, senha)));
    }

    private ResultActions login(String email, String senha) throws Exception {
        return anon.perform(json(post("/api/auth/login"), """
                {"email": "%s", "senha": "%s"}""".formatted(email, senha)));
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
