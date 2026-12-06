package com.cofrinhofinance.telegram;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.BeforeEach;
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
import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountRepository;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;
import com.cofrinhofinance.transaction.Origem;
import com.cofrinhofinance.transaction.Transaction;
import com.cofrinhofinance.transaction.TransactionRepository;

/** O usuário de teste tem telegram_chat_id = 4242 (application-test.yml). */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class TelegramWebhookIntegrationTest {

    private static final String SECRET = "segredo-webhook-de-teste";
    private static final long CHAT = 4242;
    private static final AtomicLong UPDATE_IDS = new AtomicLong(1_000);

    @Autowired WebApplicationContext context;
    @Autowired OwnerRepository owners;
    @Autowired AccountRepository accounts;
    @Autowired TransactionRepository transactions;

    MockMvc mvc;
    Owner admin;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        admin = owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow();
    }

    // -------------------------------------------------------------- segurança

    @Test
    void recusaSemHeaderOuComSegredoErrado() throws Exception {
        mvc.perform(post("/api/integration/telegram-webhook").contentType(MediaType.APPLICATION_JSON)
                        .content(update(1, CHAT, "/help")))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/integration/telegram-webhook").contentType(MediaType.APPLICATION_JSON)
                        .header(TelegramWebhookController.SECRET_HEADER, "errado")
                        .content(update(2, CHAT, "/help")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void ignoraChatNaoAutorizadoSemResponder() throws Exception {
        criarConta("Nubank", Moeda.BRL);
        send(9999, "/gasto 10 Mercado")
                .andExpect(status().isOk())
                .andExpect(content().string(""));
        assertThat(transacoes()).isEmpty();
    }

    @Test
    void ignoraUpdateSemTexto() throws Exception {
        mvc.perform(post("/api/integration/telegram-webhook").contentType(MediaType.APPLICATION_JSON)
                        .header(TelegramWebhookController.SECRET_HEADER, SECRET)
                        .content("{\"update_id\": 5, \"edited_message\": {\"chat\": {\"id\": 4242}}}"))
                .andExpect(status().isOk())
                .andExpect(content().string(""));
    }

    // ------------------------------------------------------------ lançamentos

    @Test
    void registraGastoNaContaPadrao() throws Exception {
        criarConta("Nubank", Moeda.BRL);

        send(CHAT, "/gasto 25,90 mercado feira da semana")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.method").value("sendMessage"))
                .andExpect(jsonPath("$.chat_id").value(CHAT))
                .andExpect(jsonPath("$.text").value("✅ Gasto de R$ 25,90 em Mercado registrado"));

        Transaction t = transacoes().getFirst();
        assertThat(t.getValor()).isEqualByComparingTo("25.90");
        assertThat(t.getTipo()).isEqualTo(Tipo.DESPESA);
        assertThat(t.getCategory().getNome()).isEqualTo("Mercado");
        assertThat(t.getDescricao()).isEqualTo("feira da semana");
        assertThat(t.getOrigem()).isEqualTo(Origem.TELEGRAM);
    }

    @Test
    void registraEntradaEmOutraContaComArroba() throws Exception {
        criarConta("Nubank", Moeda.BRL);
        criarConta("Wise", Moeda.EUR);

        send(CHAT, "/entrada 1.500,00 salario @wise")
                .andExpect(jsonPath("$.text").value("✅ Entrada de € 1.500,00 em Salário registrada (Wise)"));

        assertThat(transacoes()).singleElement().satisfies(t -> {
            assertThat(t.getAccount().getNome()).isEqualTo("Wise");
            assertThat(t.getTipo()).isEqualTo(Tipo.RECEITA);
        });
    }

    @Test
    void mensagensDeErroAmigaveis() throws Exception {
        send(CHAT, "/gasto 10 Mercado").andExpect(jsonPath("$.text").value(
                "❌ Você ainda não tem contas. Crie uma com /add_conta Nubank BRL"));

        criarConta("Nubank", Moeda.BRL);
        send(CHAT, "/gasto abc Mercado").andExpect(jsonPath("$.text").value(
                "❌ Valor inválido: \"abc\". Use o formato 25,90."));
        send(CHAT, "/gasto 10 Inexistente").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.startsWith("❌ Categoria \"Inexistente\" não encontrada.")));
        send(CHAT, "/gasto 10 Salário").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.containsString("Categorias de despesa")));
        send(CHAT, "/gasto 10 Mercado @Itau").andExpect(jsonPath("$.text").value(
                "❌ Conta \"Itau\" não encontrada. Suas contas: Nubank"));
        send(CHAT, "/gasto").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.startsWith("Uso: /gasto")));
        send(CHAT, "/foo").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.containsString("não existe")));
        send(CHAT, "bom dia").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.containsString("/help")));

        assertThat(transacoes()).isEmpty();
    }

    @Test
    void updateRepetidoNaoDuplicaLancamento() throws Exception {
        criarConta("Nubank", Moeda.BRL);
        long id = UPDATE_IDS.incrementAndGet();
        sendWithId(id, CHAT, "/gasto 10 Mercado").andExpect(jsonPath("$.text").exists());
        sendWithId(id, CHAT, "/gasto 10 Mercado").andExpect(content().string(""));
        assertThat(transacoes()).hasSize(1);
    }

    // ------------------------------------------------------ contas e categorias

    @Test
    void criaEListaContasComSaldo() throws Exception {
        send(CHAT, "/add-conta Conta Conjunta brl")
                .andExpect(jsonPath("$.text").value("✅ Conta Conta Conjunta (BRL) criada"));
        send(CHAT, "/add_conta Wise EUR").andExpect(jsonPath("$.text").value("✅ Conta Wise (EUR) criada"));
        send(CHAT, "/add_conta Wise EUR").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.startsWith("❌ Já existe")));
        send(CHAT, "/add_conta Poupança USD").andExpect(jsonPath("$.text").value(
                "❌ Moeda \"USD\" inválida. Use BRL ou EUR."));

        send(CHAT, "/entrada 100 Salário @Conta_Conjunta");
        send(CHAT, "/gasto 30,50 Mercado @Conta_Conjunta");

        send(CHAT, "/contas").andExpect(jsonPath("$.text").value("""
                💳 Suas contas:
                • Conta Conjunta (BRL): R$ 69,50 ⭐ padrão
                • Wise (EUR): € 0,00"""));
    }

    @Test
    void criaCategoriaEUsaEmSeguida() throws Exception {
        criarConta("Nubank", Moeda.BRL);

        send(CHAT, "/add_categoria Pet Shop despesa")
                .andExpect(jsonPath("$.text").value("✅ Categoria Pet Shop (despesa) criada"));
        send(CHAT, "/add-categoria pet shop despesa")
                .andExpect(jsonPath("$.text").value("❌ A categoria \"Pet Shop\" já existe."));
        send(CHAT, "/add_categoria Bonus qualquer")
                .andExpect(jsonPath("$.text").value(org.hamcrest.Matchers.startsWith("❌ Tipo \"qualquer\" inválido")));

        // categoria de duas palavras + descrição
        send(CHAT, "/gasto 89,90 pet shop ração")
                .andExpect(jsonPath("$.text").value("✅ Gasto de R$ 89,90 em Pet Shop registrado"));
        assertThat(transacoes().getFirst().getDescricao()).isEqualTo("ração");

        send(CHAT, "/categorias").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.containsString("Pet Shop")));
    }

    @Test
    void ajuda() throws Exception {
        send(CHAT, "/help").andExpect(jsonPath("$.text").value(BotService.HELP));
        send(CHAT, "/start").andExpect(jsonPath("$.text").value(BotService.HELP));
    }

    // --------------------------------------------------------------- helpers

    private ResultActions send(long chatId, String text) throws Exception {
        return sendWithId(UPDATE_IDS.incrementAndGet(), chatId, text);
    }

    private ResultActions sendWithId(long updateId, long chatId, String text) throws Exception {
        return mvc.perform(post("/api/integration/telegram-webhook")
                .contentType(MediaType.APPLICATION_JSON)
                .header(TelegramWebhookController.SECRET_HEADER, SECRET)
                .content(update(updateId, chatId, text)));
    }

    private static String update(long updateId, long chatId, String text) {
        String escaped = text.replace("\\", "\\\\").replace("\"", "\\\"");
        return """
                {"update_id": %d, "message": {"message_id": 1, "date": 0,
                  "chat": {"id": %d, "type": "private"}, "from": {"id": %d, "is_bot": false, "first_name": "X"},
                  "text": "%s"}}""".formatted(updateId, chatId, chatId, escaped);
    }

    private void criarConta(String nome, Moeda moeda) {
        accounts.save(new Account(admin, nome, moeda, BigDecimal.ZERO));
    }

    private List<Transaction> transacoes() {
        return transactions.findAll().stream()
                .filter(t -> t.getAccount().getOwner().getId().equals(admin.getId()))
                .toList();
    }
}
