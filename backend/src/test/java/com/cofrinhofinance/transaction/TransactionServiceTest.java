package com.cofrinhofinance.transaction;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountService;
import com.cofrinhofinance.category.Category;
import com.cofrinhofinance.category.CategoryService;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.common.Tipo;

class TransactionServiceTest {

    private static final long OWNER = 1L;

    // 05/12/2026 01:30 UTC = ainda 04/12 em São Paulo: "hoje" precisa respeitar o fuso.
    private final Clock clock = Clock.fixed(Instant.parse("2026-12-05T01:30:00Z"), ZoneId.of("America/Sao_Paulo"));

    private TransactionRepository repo;
    private AccountService accounts;
    private CategoryService categories;
    private TransactionService service;

    private final Account conta = new Account(null, "Nubank", Moeda.BRL, BigDecimal.ZERO);
    private final Category mercado = new Category("Mercado", Tipo.DESPESA);

    @BeforeEach
    void setUp() {
        repo = mock(TransactionRepository.class);
        accounts = mock(AccountService.class);
        categories = mock(CategoryService.class);
        service = new TransactionService(repo, accounts, categories, clock);

        when(accounts.require(OWNER, 10L)).thenReturn(conta);
        when(categories.require(20L)).thenReturn(mercado);
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void herdaTipoDaCategoriaEUsaHojeNoFusoDoUsuario() {
        TransactionResponse r = service.create(OWNER, req(null, "25.90", null));

        assertThat(r.tipo()).isEqualTo(Tipo.DESPESA);
        assertThat(r.data()).isEqualTo(LocalDate.of(2026, 12, 4));
        assertThat(r.valor()).isEqualByComparingTo("25.90");
    }

    @Test
    void recusaTipoDiferenteDaCategoria() {
        assertThatThrownBy(() -> service.create(OWNER, req(Tipo.RECEITA, "10", null)))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("Mercado");
        verify(repo, never()).save(any());
    }

    @Test
    void propagaContaInexistenteOuDeOutroOwner() {
        when(accounts.require(OWNER, 99L)).thenThrow(new NotFoundException("Conta 99 não encontrada."));
        TransactionRequest req = new TransactionRequest(99L, 20L, null, new BigDecimal("10"), null, null);

        assertThatThrownBy(() -> service.create(OWNER, req)).isInstanceOf(NotFoundException.class);
        verify(repo, never()).save(any());
    }

    @Test
    void descricaoEmBrancoViraNula() {
        TransactionResponse r = service.create(OWNER, req(null, "5", "   "));
        assertThat(r.descricao()).isNull();
    }

    @Test
    void recusaPeriodoInvertido() {
        TransactionFilter f = new TransactionFilter(null, null, null, LocalDate.of(2026, 2, 1), LocalDate.of(2026, 1, 1));
        assertThatThrownBy(() -> service.list(OWNER, f, Pageable.unpaged()))
                .isInstanceOf(BusinessException.class);
    }

    private static TransactionRequest req(Tipo tipo, String valor, String descricao) {
        return new TransactionRequest(10L, 20L, tipo, new BigDecimal(valor), descricao, null);
    }
}
