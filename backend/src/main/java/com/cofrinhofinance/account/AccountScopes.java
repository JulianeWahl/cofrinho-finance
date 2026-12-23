package com.cofrinhofinance.account;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.cambio.Cambio;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.Moeda;

/**
 * Resolve quais contas uma análise considera:
 * <ul>
 *   <li>{@code accountId} informado → só ela (do owner, senão 404);</li>
 *   <li>{@code moeda} informada → todas as contas nessa moeda;</li>
 *   <li>nenhum dos dois → todas, desde que estejam numa moeda só (senão 422).</li>
 * </ul>
 * Com {@code exibir}, as contas podem estar em moedas diferentes: cada uma é convertida
 * para a moeda pedida pela cotação do app (a mesma de todas as telas) antes de somar.
 */
@Component
public class AccountScopes {

    private final AccountRepository accounts;
    private final AccountService accountService;
    private final Cambio cambio;

    public AccountScopes(AccountRepository accounts, AccountService accountService, Cambio cambio) {
        this.accounts = accounts;
        this.accountService = accountService;
        this.cambio = cambio;
    }

    /** Como {@link #resolve(Long, Long, Moeda)}, convertendo tudo para {@code exibir} (se informado). */
    @Transactional(readOnly = true)
    public AccountScope resolve(Long ownerId, Long accountId, Moeda moeda, Moeda exibir) {
        if (exibir == null) {
            return resolve(ownerId, accountId, moeda);
        }
        List<Account> list = accountId != null ? List.of(accountService.require(ownerId, accountId))
                : accounts.findByOwnerIdOrderByIdAsc(ownerId).stream()
                        .filter(a -> moeda == null || a.getMoeda() == moeda).toList();
        if (list.stream().allMatch(a -> a.getMoeda() == exibir)) {
            return new AccountScope(list, exibir);
        }
        Cambio.Cotacoes c = cambio.atuais();
        BigDecimal alvo = c.taxa(exibir).orElseThrow(() -> semCotacao(exibir));
        Map<Moeda, BigDecimal> fatores = new EnumMap<>(Moeda.class);
        for (Account a : list) {
            BigDecimal reais = c.taxa(a.getMoeda()).orElseThrow(() -> semCotacao(a.getMoeda()));
            fatores.put(a.getMoeda(), reais.divide(alvo, 10, RoundingMode.HALF_UP));
        }
        return new AccountScope(list, exibir, fatores);
    }

    private static BusinessException semCotacao(Moeda m) {
        return new BusinessException("Sem cotação de " + m + " agora. Veja as moedas separadas.");
    }

    @Transactional(readOnly = true)
    public AccountScope resolve(Long ownerId, Long accountId, Moeda moeda) {
        if (accountId != null) {
            Account a = accountService.require(ownerId, accountId);
            if (moeda != null && a.getMoeda() != moeda) {
                throw new BusinessException("A conta \"" + a.getNome() + "\" é em " + a.getMoeda()
                        + ", não em " + moeda + ".");
            }
            return new AccountScope(List.of(a), a.getMoeda());
        }
        List<Account> list = accounts.findByOwnerIdOrderByIdAsc(ownerId);
        if (moeda != null) {
            return new AccountScope(list.stream().filter(a -> a.getMoeda() == moeda).toList(), moeda);
        }
        Set<Moeda> moedas = list.stream().map(Account::getMoeda).collect(Collectors.toCollection(TreeSet::new));
        if (moedas.size() > 1) {
            throw new BusinessException("As contas estão em moedas diferentes (" + moedas.stream().map(Enum::name)
                    .collect(Collectors.joining(", ")) + "). Informe accountId ou moeda.");
        }
        return new AccountScope(list, moedas.isEmpty() ? null : moedas.iterator().next());
    }
}
