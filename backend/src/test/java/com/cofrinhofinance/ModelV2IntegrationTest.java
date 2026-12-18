package com.cofrinhofinance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountRepository;
import com.cofrinhofinance.category.Category;
import com.cofrinhofinance.category.CategoryRepository;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;
import com.cofrinhofinance.transaction.Transaction;
import com.cofrinhofinance.transaction.TransactionRepository;

/**
 * Modelo v2 pela API: cartões, categorias em grupos, transferências e
 * transações ocultas (no saldo, mas fora dos relatórios).
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class ModelV2IntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired OwnerRepository owners;
    @Autowired AccountRepository accounts;
    @Autowired CategoryRepository categories;
    @Autowired TransactionRepository transactions;

    MockMvc mvc;
    Owner admin;

    @BeforeEach
    void setUp() throws Exception {
        mvc = TestAuth.authenticatedMvc(context);
        admin = owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow();
    }

    // ---------------------------------------------------------------- cartões

    @Test
    void criaCartaoComLimiteDisponivel() throws Exception {
        postJson("/api/accounts", """
                {"nome": "Ourocard", "moeda": "BRL", "tipo": "CARTAO", "instituicao": "Banco do Brasil",
                 "saldoInicial": -350.00, "limite": 2000, "diaFechamento": 20, "diaVencimento": 28}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipo").value("CARTAO"))
                .andExpect(jsonPath("$.instituicao").value("Banco do Brasil"))
                .andExpect(jsonPath("$.saldoAtual").value(-350.00))
                .andExpect(jsonPath("$.limite").value(2000))
                .andExpect(jsonPath("$.limiteDisponivel").value(1650.00))
                .andExpect(jsonPath("$.diaVencimento").value(28));

        postJson("/api/accounts", """
                {"nome": "Carteira", "moeda": "BRL", "tipo": "CARTEIRA"}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipo").value("CARTEIRA"))
                .andExpect(jsonPath("$.limite").doesNotExist())
                .andExpect(jsonPath("$.limiteDisponivel").doesNotExist());
    }

    @Test
    void validaDadosDeCartao() throws Exception {
        postJson("/api/accounts", """
                {"nome": "Sem limite", "moeda": "BRL", "tipo": "CARTAO", "diaFechamento": 20, "diaVencimento": 28}""")
                .andExpect(status().isUnprocessableContent());
        postJson("/api/accounts", """
                {"nome": "Corrente", "moeda": "BRL", "limite": 500}""")
                .andExpect(status().isUnprocessableContent());
        postJson("/api/accounts", """
                {"nome": "Dia ruim", "moeda": "BRL", "tipo": "CARTAO", "limite": 1, "diaFechamento": 32, "diaVencimento": 5}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.diaFechamento").exists());
    }

    // ------------------------------------------------------------- categorias

    @Test
    void categoriasTrazemGrupoEIcone() throws Exception {
        Category alimentacao = categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context), "Alimentação", Tipo.DESPESA)
                .orElseThrow();

        mvc.perform(get("/api/categories").param("tipo", "DESPESA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.nome == 'Mercado')].parentId").value(alimentacao.getId().intValue()))
                .andExpect(jsonPath("$[?(@.nome == 'Mercado')].icone").value("carrinho"))
                .andExpect(jsonPath("$[?(@.nome == 'Alimentação')].parentId").value((Object) null));
    }

    // ---------------------------------------- transferências e transações ocultas

    /**
     * Novembro, duas contas em BRL:
     *   conta  (saldo inicial 1000): +3000 salário, −500 lazer OCULTO, −100 pagamento da fatura (transferência)
     *   cartão (saldo inicial 0):    −100 mercado, +100 pagamento da fatura (transferência)
     */
    @Test
    void transferenciasEOcultasContamNoSaldoMasNaoNosRelatorios() throws Exception {
        Account conta = accounts.save(new Account(admin, "Conta", Moeda.BRL, new BigDecimal("1000.00")));
        Account cartao = accounts.save(Account.cartao(admin, "Cartão", Moeda.BRL, BigDecimal.ZERO, null,
                new BigDecimal("2000.00"), (short) 20, (short) 28));

        tx(conta, "Salário", Tipo.RECEITA, "3000.00", "2026-11-05");
        tx(cartao, "Mercado", Tipo.DESPESA, "100.00", "2026-11-06");
        Transaction oculta = tx(conta, "Lazer", Tipo.DESPESA, "500.00", "2026-11-07");
        oculta.setOculta(true);
        transferir(conta, cartao, "100.00", "2026-11-10");

        // Todas as contas: a transferência se anula e a oculta só mexe no saldo.
        mvc.perform(get("/api/analytics/summary").param("from", "2026-11-01").param("to", "2026-11-30"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.saldoAnterior").value(1000.00))
                .andExpect(jsonPath("$.totalEntradas").value(3000.00))
                .andExpect(jsonPath("$.totalSaidas").value(100.00))
                .andExpect(jsonPath("$.resultado").value(2900.00))
                .andExpect(jsonPath("$.saldo").value(3400.00));

        // Só a conta: o pagamento da fatura não é "saída", mas o saldo cai.
        mvc.perform(get("/api/analytics/summary").param("accountId", "" + conta.getId())
                        .param("from", "2026-11-01").param("to", "2026-11-30"))
                .andExpect(jsonPath("$.totalEntradas").value(3000.00))
                .andExpect(jsonPath("$.totalSaidas").value(0.00))
                .andExpect(jsonPath("$.saldo").value(3400.00));

        mvc.perform(get("/api/analytics/by-category").param("from", "2026-11-01").param("to", "2026-11-30"))
                .andExpect(jsonPath("$.total").value(100.00))
                .andExpect(jsonPath("$.categorias", hasSize(1)))
                .andExpect(jsonPath("$.categorias[0].nome").value("Mercado"));

        mvc.perform(get("/api/analytics/daily-balance").param("from", "2026-11-01").param("to", "2026-11-30"))
                .andExpect(jsonPath("$.dias[6].saidas").value(0.00))      // 07/11: só a oculta
                .andExpect(jsonPath("$.dias[6].saldo").value(3400.00))    // 1000 + 3000 − 100 − 500
                .andExpect(jsonPath("$.dias[29].saldo").value(3400.00));

        mvc.perform(get("/api/analytics/monthly").param("from", "2026-11").param("to", "2026-11"))
                .andExpect(jsonPath("$.meses[0].entradas").value(3000.00))
                .andExpect(jsonPath("$.meses[0].saidas").value(100.00));

        mvc.perform(get("/api/accounts"))
                .andExpect(jsonPath("$[?(@.nome == 'Cartão')].saldoAtual").value(0.00))
                .andExpect(jsonPath("$[?(@.nome == 'Cartão')].limiteDisponivel").value(2000.00))
                .andExpect(jsonPath("$[?(@.nome == 'Conta')].saldoAtual").value(3400.00));

        // A listagem esconde as ocultas por padrão e mostra a marcação quando pedidas.
        mvc.perform(get("/api/transactions").param("accountId", "" + conta.getId()))
                .andExpect(jsonPath("$.totalElements").value(2));
        mvc.perform(get("/api/transactions").param("accountId", "" + conta.getId()).param("sort", "data,asc")
                        .param("ocultas", "true"))
                .andExpect(jsonPath("$.content[1].oculta").value(true))
                .andExpect(jsonPath("$.content[2].transferId").isNotEmpty())
                .andExpect(jsonPath("$.content[2].categoryId").value((Object) null))
                .andExpect(jsonPath("$.content[0].origem").value("MANUAL"));
    }

    @Test
    void pernaDeTransferenciaNaoSeEditaSozinhaEExcluirApagaAsDuas() throws Exception {
        Account a = accounts.save(new Account(admin, "A", Moeda.BRL, BigDecimal.ZERO));
        Account b = accounts.save(new Account(admin, "B", Moeda.BRL, BigDecimal.ZERO));
        UUID id = transferir(a, b, "50.00", "2026-11-10");
        Long perna = transactions.findByTransferId(id).getFirst().getId();
        Long mercado = categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context), "Mercado", Tipo.DESPESA)
                .orElseThrow().getId();

        mvc.perform(put("/api/transactions/" + perna).contentType(MediaType.APPLICATION_JSON).content("""
                        {"accountId": %d, "categoryId": %d, "valor": 1}""".formatted(a.getId(), mercado)))
                .andExpect(status().isUnprocessableContent());

        mvc.perform(delete("/api/transactions/" + perna)).andExpect(status().isNoContent());
        assertThat(transactions.findByTransferId(id)).isEmpty();
    }

    // ------------------------------------------------------------------ apoio

    private Transaction tx(Account account, String categoria, Tipo tipo, String valor, String data) {
        return transactions.save(new Transaction(account,
                categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context), categoria, tipo).orElseThrow(),
                tipo, new BigDecimal(valor), null, LocalDate.parse(data)));
    }

    private UUID transferir(Account de, Account para, String valor, String data) {
        UUID id = UUID.randomUUID();
        BigDecimal v = new BigDecimal(valor);
        LocalDate d = LocalDate.parse(data);
        transactions.save(Transaction.transferencia(id, de, Tipo.DESPESA, v, "Transferência", d, null));
        transactions.save(Transaction.transferencia(id, para, Tipo.RECEITA, v, "Transferência", d, null));
        return id;
    }

    private org.springframework.test.web.servlet.ResultActions postJson(String url, String json) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(json));
    }
}
