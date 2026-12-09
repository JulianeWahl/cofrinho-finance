package com.cofrinhofinance.account;

import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.Moeda;

/**
 * Resolve quais contas uma análise considera:
 * <ul>
 *   <li>{@code accountId} informado → só ela (do owner, senão 404);</li>
 *   <li>{@code moeda} informada → todas as contas nessa moeda;</li>
 *   <li>nenhum dos dois → todas, desde que estejam numa moeda só (senão 422).</li>
 * </ul>
 */
@Component
public class AccountScopes {

    private final AccountRepository accounts;
    private final AccountService accountService;

    public AccountScopes(AccountRepository accounts, AccountService accountService) {
        this.accounts = accounts;
        this.accountService = accountService;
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
