package com.cofrinhofinance.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountRepository;
import com.cofrinhofinance.account.AccountScopes;
import com.cofrinhofinance.account.AccountService;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.Moeda;

class AnalyticsServiceTest {

    private static final long OWNER = 1L;

    // 01/12/2026 02:00 UTC = ainda 30/11 em São Paulo: o "mês corrente" é novembro.
    private final Clock clock = Clock.fixed(Instant.parse("2026-12-01T02:00:00Z"), ZoneId.of("America/Sao_Paulo"));

    private AnalyticsRepository repo;
    private AccountRepository accounts;
    private AnalyticsService service;

    @BeforeEach
    void setUp() {
        repo = mock(AnalyticsRepository.class);
        accounts = mock(AccountRepository.class);
        service = new AnalyticsService(repo, new AccountScopes(accounts, mock(AccountService.class), mock(com.cofrinhofinance.cambio.Cambio.class)), clock);
        when(repo.netBefore(anyCollection(), any())).thenReturn(BigDecimal.ZERO);
    }

    private static Account conta(Moeda moeda, String saldoInicial) {
        return new Account(null, "c", moeda, new BigDecimal(saldoInicial));
    }

    @Test
    void resumoPadraoEhOMesCorrenteNoFusoDoUsuario() {
        when(accounts.findByOwnerIdOrderByIdAsc(OWNER)).thenReturn(List.of(conta(Moeda.BRL, "10")));

        var r = service.summary(OWNER, null, null, null, null);

        assertThat(r.from()).isEqualTo(LocalDate.of(2026, 11, 1));
        assertThat(r.to()).isEqualTo(LocalDate.of(2026, 11, 30));
        assertThat(r.moeda()).isEqualTo(Moeda.BRL);
        assertThat(r.saldo()).isEqualByComparingTo("10");
    }

    @Test
    void saldoDiarioPadraoSaoOsUltimos30Dias() {
        when(accounts.findByOwnerIdOrderByIdAsc(OWNER)).thenReturn(List.of(conta(Moeda.EUR, "0")));

        var r = service.dailyBalance(OWNER, null, null, null, null);

        assertThat(r.from()).isEqualTo(LocalDate.of(2026, 11, 1));
        assertThat(r.to()).isEqualTo(LocalDate.of(2026, 11, 30));
        assertThat(r.dias()).hasSize(30);
    }

    @Test
    void mensalPadraoSaoOsUltimos12Meses() {
        when(accounts.findByOwnerIdOrderByIdAsc(OWNER)).thenReturn(List.of(conta(Moeda.BRL, "0")));

        var r = service.monthly(OWNER, null, null, null, null);

        assertThat(r.from()).isEqualTo(YearMonth.of(2025, 12));
        assertThat(r.to()).isEqualTo(YearMonth.of(2026, 11));
        assertThat(r.meses()).hasSize(12);
        verify(repo).dailyTotals(anyCollection(), eq(LocalDate.of(2025, 12, 1)), eq(LocalDate.of(2026, 11, 30)));
    }

    @Test
    void recusaSomarContasDeMoedasDiferentes() {
        when(accounts.findByOwnerIdOrderByIdAsc(OWNER))
                .thenReturn(List.of(conta(Moeda.BRL, "0"), conta(Moeda.EUR, "0")));

        assertThatThrownBy(() -> service.summary(OWNER, null, null, null, null))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("BRL, EUR");
    }

    @Test
    void semContasRetornaZerosSemConsultarOBanco() {
        when(accounts.findByOwnerIdOrderByIdAsc(OWNER)).thenReturn(List.of());

        var r = service.summary(OWNER, null, null, null, null);
        var c = service.byCategory(OWNER, null, null, null, null, null, null);

        assertThat(r.moeda()).isNull();
        assertThat(r.saldo()).isEqualByComparingTo("0");
        assertThat(c.categorias()).isEmpty();
        verifyNoInteractions(repo);
    }

    @Test
    void validaPeriodo() {
        when(accounts.findByOwnerIdOrderByIdAsc(OWNER)).thenReturn(List.of(conta(Moeda.BRL, "0")));

        assertThatThrownBy(() -> service.summary(OWNER, null, null, LocalDate.of(2026, 2, 1), LocalDate.of(2026, 1, 1)))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.dailyBalance(OWNER, null, null, LocalDate.of(2020, 1, 1), LocalDate.of(2026, 1, 1)))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("máximo");
        assertThatThrownBy(() -> service.monthly(OWNER, null, null, YearMonth.of(2000, 1), YearMonth.of(2026, 1)))
                .isInstanceOf(BusinessException.class);
    }
}
