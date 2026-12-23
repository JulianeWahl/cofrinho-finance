package com.cofrinhofinance.telegram;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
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
import com.cofrinhofinance.category.CategoryRepository;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.recurring.Periodicidade;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionRequest;
import com.cofrinhofinance.recurring.SubscriptionService;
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
    @Autowired SubscriptionService subscriptions;
    @Autowired CategoryRepository categories;
    @Autowired Clock clock;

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
    void chatSemVinculoSoRecebeComoVincular() throws Exception {
        criarConta("Nubank", Moeda.BRL);
        send(9999, "/gasto 10 Mercado")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.text").value(VinculoService.COMO_VINCULAR));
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
    void mesmosLimitesDaTela() throws Exception {
        criarConta("Nubank", Moeda.BRL);
        send(CHAT, "/gasto 1.000.000.000,00 Mercado").andExpect(jsonPath("$.text").value(
                "❌ O valor máximo é 999.999.999,99."));
        send(CHAT, "/gasto 0 Mercado").andExpect(jsonPath("$.text").value(
                "❌ Digite um valor maior que zero."));
        send(CHAT, "/parcelado 4900 49x Mercado").andExpect(jsonPath("$.text").value(
                "❌ O número de parcelas vai de 2x a 48x."));
        assertThat(transacoes()).isEmpty();

        send(CHAT, "/gasto 10 Mercado " + "palavra ".repeat(30)).andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.startsWith("✅")));
        assertThat(transacoes().getFirst().getDescricao()).hasSize(140).endsWith("…");
    }

    @Test
    void muitasMensagensSeguidasEsperam() throws Exception {
        for (int i = 0; i < TelegramWebhookController.MAX_POR_MINUTO; i++) {
            send(CHAT + 7, "oi").andExpect(status().isOk());
        }
        send(CHAT + 7, "oi").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.startsWith("⏳ Muitas mensagens seguidas")));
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
        send(CHAT, "/add_conta Nomad usd").andExpect(jsonPath("$.text").value("✅ Conta Nomad (USD) criada"));
        send(CHAT, "/add_conta Poupança GBP").andExpect(jsonPath("$.text").value(
                "❌ Moeda \"GBP\" inválida. Use BRL, EUR ou USD."));

        send(CHAT, "/entrada 100 Salário @Conta_Conjunta");
        send(CHAT, "/gasto 30,50 Mercado @Conta_Conjunta");

        send(CHAT, "/contas").andExpect(jsonPath("$.text").value("""
                💳 Suas contas:
                • Conta Conjunta (BRL): R$ 69,50 ⭐ padrão
                • Wise (EUR): € 0,00
                • Nomad (USD): US$ 0,00"""));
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

    // ----------------------------------------------------- comandos da v2

    @Test
    void parceladoVaiParaOCartaoEDesfazerApagaTudo() throws Exception {
        criarConta("Conta", Moeda.BRL);
        accounts.save(Account.cartao(admin, "Nubank", Moeda.BRL, BigDecimal.ZERO, "Nubank",
                new BigDecimal("5000"), (short) 3, (short) 10));

        send(CHAT, "/parcelado 1.200 10x compras fone novo").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.startsWith("✅ fone novo: 10x de R$ 120,00 em Compras (Nubank)")));
        List<Transaction> parcelas = transacoes();
        assertThat(parcelas).hasSize(10)
                .allSatisfy(t -> {
                    assertThat(t.getAccount().getNome()).isEqualTo("Nubank");
                    assertThat(t.getOrigem()).isEqualTo(Origem.TELEGRAM);
                });

        send(CHAT, "/desfazer").andExpect(jsonPath("$.text").value(
                "↩️ Parcelamento desfeito: fone novo (R$ 1.200,00 em 10x)"));
        assertThat(transacoes()).isEmpty();

        send(CHAT, "/parcelado 100 1x compras").andExpect(jsonPath("$.text").value(
                "❌ O número de parcelas vai de 2x a 48x."));
        send(CHAT, "/parcelado 100 dez compras").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.startsWith("❌ Informe o número de parcelas")));
    }

    @Test
    void desfazerApagaSoOUltimoDoBot() throws Exception {
        criarConta("Nubank", Moeda.BRL);
        send(CHAT, "/desfazer").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.startsWith("Nada para desfazer")));

        send(CHAT, "/gasto 10 Mercado pão");
        send(CHAT, "/gasto 25,90 Mercado feira");
        send(CHAT, "/desfazer").andExpect(jsonPath("$.text").value(
                "↩️ Desfeito: gasto de R$ 25,90 em Mercado (feira)"));
        assertThat(transacoes()).extracting(Transaction::getDescricao).containsExactly("pão");
    }

    @Test
    void faturaSemECom() throws Exception {
        send(CHAT, "/fatura").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.startsWith("Você ainda não tem cartões")));
        accounts.save(Account.cartao(admin, "Nubank", Moeda.BRL, BigDecimal.ZERO, "Nubank",
                new BigDecimal("5000"), (short) 3, (short) 10));
        send(CHAT, "/gasto 300 Mercado @Nubank");

        send(CHAT, "/fatura").andExpect(jsonPath("$.text").value(org.hamcrest.Matchers.allOf(
                org.hamcrest.Matchers.startsWith("💳 Nubank"),
                org.hamcrest.Matchers.containsString("• Fatura aberta: R$ 300,00"),
                org.hamcrest.Matchers.containsString("Disponível: R$ 4.700,00 de R$ 5.000,00"))));
        send(CHAT, "/fatura @Inter").andExpect(jsonPath("$.text").value(
                "❌ Cartão \"Inter\" não encontrado. Seus cartões: Nubank"));
    }

    @Test
    void assinaturas() throws Exception {
        send(CHAT, "/assinaturas").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.startsWith("Nenhuma assinatura ativa")));
        criarConta("Nubank", Moeda.BRL);
        Account conta = accounts.findByOwnerIdOrderByIdAsc(admin.getId()).getFirst();
        subscriptions.create(admin.getId(), new SubscriptionRequest(conta.getId(),
                categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context), "Assinaturas", Tipo.DESPESA).orElseThrow().getId(),
                "Streaming", new BigDecimal("39.90"), Periodicidade.MENSAL, LocalDate.now(clock).plusDays(1), true));

        send(CHAT, "/assinaturas").andExpect(jsonPath("$.text").value("""
                🔁 1 assinatura ativa · R$ 39,90/mês
                • Streaming: R$ 39,90 amanhã"""));
    }

    @Test
    void resumoDoMes() throws Exception {
        criarConta("Nubank", Moeda.BRL);
        send(CHAT, "/entrada 1000 Salário");
        send(CHAT, "/gasto 250 Mercado");

        send(CHAT, "/resumo").andExpect(jsonPath("$.text").value(org.hamcrest.Matchers.allOf(
                org.hamcrest.Matchers.containsString("Entradas: R$ 1.000,00"),
                org.hamcrest.Matchers.containsString("Saídas: R$ 250,00"),
                org.hamcrest.Matchers.containsString("Resultado: +R$ 750,00"),
                org.hamcrest.Matchers.containsString("Maiores gastos: 🛒 Mercado R$ 250,00"))));
        send(CHAT, "/resumo abacaxi").andExpect(jsonPath("$.text").value(
                org.hamcrest.Matchers.startsWith("❌ Mês \"abacaxi\" não reconhecido")));
    }

    @Test
    void sincronizarSemPluggyConfigurada() throws Exception {
        send(CHAT, "/sincronizar").andExpect(jsonPath("$.text").value(
                "A conexão com bancos (Open Finance) não está ativada neste servidor."));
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
