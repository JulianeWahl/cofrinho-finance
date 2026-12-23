package com.cofrinhofinance.analytics;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.TestAuth;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountRepository;
import com.cofrinhofinance.category.CategoryRepository;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;
import com.cofrinhofinance.transaction.Transaction;
import com.cofrinhofinance.transaction.TransactionRepository;

/**
 * Cenário (conta A, BRL, saldo inicial 1000):
 *   31/10  +200,00  Salário        (antes do período)
 *   01/11  -100,00  Mercado
 *   01/11   -50,00  Restaurante
 *   03/11 +3000,00  Salário
 *   03/11   -30,50  Mercado
 *   01/12   -10,00  Transporte     (depois do período)
 * Conta B (EUR) tem um gasto em 02/11 que nunca pode vazar para a conta A.
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class AnalyticsIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired OwnerRepository owners;
    @Autowired AccountRepository accounts;
    @Autowired CategoryRepository categories;
    @Autowired TransactionRepository transactions;

    MockMvc mvc;
    Account contaA;
    Account contaB;

    @BeforeEach
    void setUp() throws Exception {
        mvc = TestAuth.authenticatedMvc(context);
        Owner admin = owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow();
        contaA = accounts.save(new Account(admin, "Conta A", Moeda.BRL, new BigDecimal("1000.00")));
        contaB = accounts.save(new Account(admin, "Conta B", Moeda.EUR, BigDecimal.ZERO));

        tx(contaA, "Salário", Tipo.RECEITA, "200.00", "2026-10-31");
        tx(contaA, "Mercado", Tipo.DESPESA, "100.00", "2026-11-01");
        tx(contaA, "Restaurante", Tipo.DESPESA, "50.00", "2026-11-01");
        tx(contaA, "Salário", Tipo.RECEITA, "3000.00", "2026-11-03");
        tx(contaA, "Mercado", Tipo.DESPESA, "30.50", "2026-11-03");
        tx(contaA, "Transporte", Tipo.DESPESA, "10.00", "2026-12-01");
        tx(contaB, "Mercado", Tipo.DESPESA, "999.00", "2026-11-02");
    }

    @Test
    void resumoDoPeriodo() throws Exception {
        mvc.perform(get("/api/analytics/summary").param("accountId", "" + contaA.getId())
                        .param("from", "2026-11-01").param("to", "2026-11-30"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.moeda").value("BRL"))
                .andExpect(jsonPath("$.saldoAnterior").value(1200.00))
                .andExpect(jsonPath("$.totalEntradas").value(3000.00))
                .andExpect(jsonPath("$.totalSaidas").value(180.50))
                .andExpect(jsonPath("$.resultado").value(2819.50))
                .andExpect(jsonPath("$.saldo").value(4019.50));
    }

    @Test
    void totalPorCategoria() throws Exception {
        mvc.perform(get("/api/analytics/by-category").param("accountId", "" + contaA.getId())
                        .param("from", "2026-11-01").param("to", "2026-11-30"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tipo").value("DESPESA"))
                .andExpect(jsonPath("$.total").value(180.50))
                .andExpect(jsonPath("$.categorias", hasSize(2)))
                .andExpect(jsonPath("$.categorias[0].nome").value("Mercado"))
                .andExpect(jsonPath("$.categorias[0].total").value(130.50))
                .andExpect(jsonPath("$.categorias[0].percentual").value(72.30))
                .andExpect(jsonPath("$.categorias[1].nome").value("Restaurante"));

        mvc.perform(get("/api/analytics/by-category").param("accountId", "" + contaA.getId())
                        .param("from", "2026-11-01").param("to", "2026-11-30").param("tipo", "RECEITA"))
                .andExpect(jsonPath("$.categorias", hasSize(1)))
                .andExpect(jsonPath("$.categorias[0].percentual").value(100.00));
    }

    @Test
    void saldoDiario() throws Exception {
        mvc.perform(get("/api/analytics/daily-balance").param("accountId", "" + contaA.getId())
                        .param("from", "2026-11-01").param("to", "2026-11-04"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dias", hasSize(4)))
                .andExpect(jsonPath("$.dias[0].data").value("2026-11-01"))
                .andExpect(jsonPath("$.dias[0].saidas").value(150.00))
                .andExpect(jsonPath("$.dias[0].saldo").value(1050.00))
                .andExpect(jsonPath("$.dias[1].saldo").value(1050.00))
                .andExpect(jsonPath("$.dias[2].saldo").value(4019.50))
                .andExpect(jsonPath("$.dias[3].saldo").value(4019.50));
    }

    @Test
    void mensal() throws Exception {
        mvc.perform(get("/api/analytics/monthly").param("accountId", "" + contaA.getId())
                        .param("from", "2026-10").param("to", "2026-12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.from").value("2026-10"))
                .andExpect(jsonPath("$.meses", hasSize(3)))
                .andExpect(jsonPath("$.meses[0].mes").value("2026-10"))
                .andExpect(jsonPath("$.meses[0].entradas").value(200.00))
                .andExpect(jsonPath("$.meses[1].saidas").value(180.50))
                .andExpect(jsonPath("$.meses[2].saidas").value(10.00));
    }

    @Test
    void semAccountIdComMoedasDiferentesPedeUmaConta() throws Exception {
        mvc.perform(get("/api/analytics/summary"))
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void exibirConverteCadaMoedaPelaCotacaoDoAppAntesDeSomar() throws Exception {
        // euro a R$ 6,00 (PTAX dos testes): os € 999 da conta B viram R$ 5.994,00
        mvc.perform(get("/api/analytics/summary").param("exibir", "BRL")
                        .param("from", "2026-11-01").param("to", "2026-11-30"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.moeda").value("BRL"))
                .andExpect(jsonPath("$.saldoAnterior").value(1200.00))
                .andExpect(jsonPath("$.totalSaidas").value(6174.50))
                .andExpect(jsonPath("$.saldo").value(-1974.50));
        mvc.perform(get("/api/analytics/by-category").param("exibir", "BRL")
                        .param("from", "2026-11-01").param("to", "2026-11-30"))
                .andExpect(jsonPath("$.categorias[0].nome").value("Mercado"))
                .andExpect(jsonPath("$.categorias[0].total").value(6124.50));
        // uma conta em reais vista em euros
        mvc.perform(get("/api/analytics/summary").param("accountId", "" + contaA.getId()).param("exibir", "EUR")
                        .param("from", "2026-11-01").param("to", "2026-11-30"))
                .andExpect(jsonPath("$.moeda").value("EUR"))
                .andExpect(jsonPath("$.saldoAnterior").value(200.00));
        // na própria moeda: nada muda
        mvc.perform(get("/api/analytics/summary").param("accountId", "" + contaA.getId()).param("exibir", "BRL")
                        .param("from", "2026-11-01").param("to", "2026-11-30"))
                .andExpect(jsonPath("$.saldo").value(4019.50));
    }

    @Test
    void semAccountIdSomaContasDaMesmaMoeda() throws Exception {
        transactions.deleteAll(transactions.findAll().stream()
                .filter(t -> t.getAccount().getId().equals(contaB.getId())).toList());
        accounts.delete(contaB);
        Owner admin = owners.findByEmail(TestAuth.ADMIN_EMAIL).orElseThrow();
        Account contaC = accounts.save(new Account(admin, "Conta C", Moeda.BRL, new BigDecimal("500.00")));
        tx(contaC, "Freelance", Tipo.RECEITA, "100.00", "2026-11-10");

        mvc.perform(get("/api/analytics/summary").param("from", "2026-11-01").param("to", "2026-11-30"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.saldoAnterior").value(1700.00))
                .andExpect(jsonPath("$.totalEntradas").value(3100.00))
                .andExpect(jsonPath("$.saldo").value(4619.50));
    }

    @Test
    void contaDeOutroOwnerDa404() throws Exception {
        Owner outro = owners.save(new Owner("Outra", "outra-analytics@teste.local", "x"));
        Account alheia = accounts.save(new Account(outro, "Alheia", Moeda.BRL, BigDecimal.ZERO));

        mvc.perform(get("/api/analytics/summary").param("accountId", "" + alheia.getId()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/analytics/daily-balance").param("accountId", "" + alheia.getId()))
                .andExpect(status().isNotFound());
    }

    @Test
    void periodoInvalidoOuLongoDemais() throws Exception {
        mvc.perform(get("/api/analytics/daily-balance").param("accountId", "" + contaA.getId())
                        .param("from", "2026-11-10").param("to", "2026-11-01"))
                .andExpect(status().isUnprocessableContent());
        mvc.perform(get("/api/analytics/daily-balance").param("accountId", "" + contaA.getId())
                        .param("from", "2020-01-01").param("to", "2026-11-01"))
                .andExpect(status().isUnprocessableContent());
        mvc.perform(get("/api/analytics/monthly").param("accountId", "" + contaA.getId()).param("from", "2026/10"))
                .andExpect(status().isBadRequest());
    }

    private void tx(Account account, String categoria, Tipo tipo, String valor, String data) {
        transactions.save(new Transaction(account,
                categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(TestAuth.adminId(context), categoria, tipo).orElseThrow(),
                tipo, new BigDecimal(valor), null, LocalDate.parse(data)));
    }
}
