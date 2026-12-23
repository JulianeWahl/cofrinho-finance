package com.cofrinhofinance.telegram;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.TestAuth;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.owner.OwnerRepository;
import com.jayway.jsonpath.JsonPath;

import jakarta.persistence.EntityManager;

/** Cada pessoa liga o próprio chat à própria conta, e o bot responde com os dados dela. */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class TelegramVinculoIntegrationTest {

    private static final String SECRET = "segredo-webhook-de-teste";
    private static final long CHAT_ADMIN = 4242;
    private static final long CHAT_DA_B = 7777;
    private static final AtomicLong UPDATE_IDS = new AtomicLong(50_000);

    @Autowired WebApplicationContext context;
    @Autowired OwnerRepository owners;
    @Autowired TentativasDeVinculo tentativas;
    @Autowired JdbcTemplate jdbc;
    @Autowired EntityManager em;

    MockMvc telegram;
    MockMvc admin;
    MockMvc b;

    @BeforeEach
    void setUp() throws Exception {
        tentativas.zerar();
        telegram = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        admin = TestAuth.authenticatedMvc(context);
        b = TestAuth.novoUsuario(context, "bia-bot@teste.local");
        admin.perform(post("/api/accounts").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\": \"Conta secreta da admin\", \"moeda\": \"BRL\"}")).andExpect(status().isCreated());
        b.perform(post("/api/accounts").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\": \"Carteira da Bia\", \"moeda\": \"BRL\"}")).andExpect(status().isCreated());
    }

    @Test
    void bVinculaOProprioChatEOBotUsaSoOsDadosDela() throws Exception {
        b.perform(get("/api/bot")).andExpect(jsonPath("$.vinculado").value(false));
        String codigo = gerarCodigo(b);

        enviar(CHAT_DA_B, "/vincular " + codigo)
                .andExpect(jsonPath("$.text").value(startsWith("✅ Pronto, Usuário! Este chat agora é do seu cofrinho.")));
        b.perform(get("/api/bot")).andExpect(jsonPath("$.vinculado").value(true));

        enviar(CHAT_DA_B, "/contas")
                .andExpect(jsonPath("$.text").value(containsString("Carteira da Bia")))
                .andExpect(jsonPath("$.text").value(not(containsString("Conta secreta da admin"))));
        enviar(CHAT_ADMIN, "/contas")
                .andExpect(jsonPath("$.text").value(containsString("Conta secreta da admin")))
                .andExpect(jsonPath("$.text").value(not(containsString("Carteira da Bia"))));

        // o código valeu uma vez: outro chat não aproveita
        enviar(9001, "/vincular " + codigo).andExpect(jsonPath("$.text").value(VinculoService.CODIGO_INVALIDO));
    }

    @Test
    void oLinkDoAppVinculaPeloStart() throws Exception {
        String resposta = b.perform(post("/api/bot/vinculo")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String codigo = JsonPath.read(resposta, "$.codigo");
        enviar(CHAT_DA_B, "/start " + codigo.substring(0, 3) + " " + codigo.substring(3))
                .andExpect(jsonPath("$.text").value(startsWith("✅ Pronto")));
    }

    @Test
    void chatSemVinculoNaoVeNadaENaoRegistraNada() throws Exception {
        for (String texto : new String[] {"/contas", "/gasto 10 Mercado", "/resumo", "oi", "/start", "/vincular"}) {
            enviar(CHAT_DA_B, texto).andExpect(jsonPath("$.text").value(VinculoService.COMO_VINCULAR));
        }
        admin.perform(get("/api/transactions")).andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void codigoVencidoOuSubstituidoNaoVale() throws Exception {
        String primeiro = gerarCodigo(b);
        String segundo = gerarCodigo(b);
        if (!primeiro.equals(segundo)) {
            enviar(CHAT_DA_B, "/vincular " + primeiro).andExpect(jsonPath("$.text").value(VinculoService.CODIGO_INVALIDO));
        }
        em.flush();
        jdbc.update("update telegram_vinculo set expira_em = now() - interval '1 minute'");
        em.clear();
        enviar(CHAT_DA_B, "/vincular " + segundo).andExpect(jsonPath("$.text").value(VinculoService.CODIGO_INVALIDO));
    }

    @Test
    void cincoErrosSeguramAteOCodigoCerto() throws Exception {
        String certo = gerarCodigo(b);
        String errado = certo.equals("123456") ? "654321" : "123456";
        for (int i = 0; i < TentativasDeVinculo.MAX_POR_CHAT; i++) {
            enviar(CHAT_DA_B, "/vincular " + errado).andExpect(jsonPath("$.text").value(VinculoService.CODIGO_INVALIDO));
        }
        enviar(CHAT_DA_B, "/vincular " + certo).andExpect(jsonPath("$.text").value(VinculoService.MUITAS_TENTATIVAS));
        b.perform(get("/api/bot")).andExpect(jsonPath("$.vinculado").value(false));
    }

    @Test
    void desvincularDesligaOChat() throws Exception {
        enviar(CHAT_DA_B, "/vincular " + gerarCodigo(b));
        b.perform(delete("/api/bot/vinculo")).andExpect(status().isNoContent());
        b.perform(get("/api/bot")).andExpect(jsonPath("$.vinculado").value(false));
        enviar(CHAT_DA_B, "/contas").andExpect(jsonPath("$.text").value(VinculoService.COMO_VINCULAR));
    }

    @Test
    void chatJaVinculadoNaoPassaParaOutraConta() throws Exception {
        enviar(CHAT_ADMIN, "/vincular " + gerarCodigo(b))
                .andExpect(jsonPath("$.text").value(startsWith("Este chat já está ligado à conta de Admin Teste.")));
        assertThat(owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow().getTelegramChatId()).isEqualTo(CHAT_ADMIN);
        b.perform(get("/api/bot")).andExpect(jsonPath("$.vinculado").value(false));
    }

    @Test
    void vincularOutroChatTrocaODaConta() throws Exception {
        enviar(CHAT_DA_B, "/vincular " + gerarCodigo(b));
        enviar(8888, "/vincular " + gerarCodigo(b)).andExpect(jsonPath("$.text").value(startsWith("✅ Pronto")));
        enviar(CHAT_DA_B, "/contas").andExpect(jsonPath("$.text").value(VinculoService.COMO_VINCULAR));
        enviar(8888, "/contas").andExpect(jsonPath("$.text").value(containsString("Carteira da Bia")));
    }

    // ------------------------------------------------------------------ apoio

    private static String gerarCodigo(MockMvc quem) throws Exception {
        return JsonPath.read(quem.perform(post("/api/bot/vinculo")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "$.codigo");
    }

    private ResultActions enviar(long chatId, String texto) throws Exception {
        return telegram.perform(post("/api/integration/telegram-webhook")
                .contentType(MediaType.APPLICATION_JSON)
                .header(TelegramWebhookController.SECRET_HEADER, SECRET)
                .content("""
                        {"update_id": %d, "message": {"message_id": 1, "date": 0,
                          "chat": {"id": %d, "type": "private"}, "from": {"id": %d, "is_bot": false, "first_name": "X"},
                          "text": "%s"}}""".formatted(UPDATE_IDS.incrementAndGet(), chatId, chatId, texto)))
                .andExpect(status().isOk());
    }
}
