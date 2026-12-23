package com.cofrinhofinance.account;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.ConflictException;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;
import com.cofrinhofinance.transaction.TransactionRepository;

@Service
public class AccountService {

    /** "Até o fim dos tempos" que ainda cabe numa data do Postgres. */
    private static final LocalDate SEM_LIMITE = LocalDate.of(9999, 12, 31);

    private final AccountRepository accounts;
    private final OwnerRepository owners;
    private final TransactionRepository transactions;
    private final Clock clock;

    public AccountService(AccountRepository accounts, OwnerRepository owners, TransactionRepository transactions,
                          Clock clock) {
        this.accounts = accounts;
        this.owners = owners;
        this.transactions = transactions;
        this.clock = clock;
    }

    /**
     * Contas do owner com o saldo de hoje (lançamentos futuros, como parcelas a
     * vencer, ainda não contam). Nos cartões, o limite disponível desconta também
     * as parcelas futuras, como o banco faz. Duas queries agregadas, sem N+1.
     */
    @Transactional(readOnly = true)
    public List<AccountResponse> list(Long ownerId) {
        Map<Long, BigDecimal> ateHoje = transactions.netMovementByAccount(ownerId, LocalDate.now(clock));
        Map<Long, BigDecimal> total = transactions.netMovementByAccount(ownerId, SEM_LIMITE);
        return accounts.findByOwnerIdOrderByIdAsc(ownerId).stream()
                .map(a -> AccountResponse.of(a,
                        a.getSaldoInicial().add(ateHoje.getOrDefault(a.getId(), BigDecimal.ZERO)),
                        a.getSaldoInicial().add(total.getOrDefault(a.getId(), BigDecimal.ZERO))))
                .toList();
    }

    @Transactional(readOnly = true)
    public AccountResponse get(Long ownerId, Long accountId) {
        Account a = require(ownerId, accountId);
        return AccountResponse.of(a, currentBalance(a), committedBalance(a));
    }

    @Transactional
    public AccountResponse create(Long ownerId, AccountRequest req) {
        String nome = req.nome().trim();
        if (accounts.existsByOwnerIdAndNomeIgnoreCase(ownerId, nome)) {
            throw new ConflictException("Já existe uma conta chamada \"" + nome + "\".");
        }
        BigDecimal saldoInicial = req.saldoInicial() == null ? BigDecimal.ZERO : req.saldoInicial();
        TipoConta tipo = req.tipo() == null ? TipoConta.CORRENTE : req.tipo();
        String instituicao = StringUtils.hasText(req.instituicao()) ? req.instituicao().trim() : null;
        Owner owner = owners.getReferenceById(ownerId);
        boolean temDadosDeCartao = req.limite() != null || req.diaFechamento() != null || req.diaVencimento() != null;

        Account a;
        if (tipo == TipoConta.CARTAO) {
            if (req.limite() == null || req.diaFechamento() == null || req.diaVencimento() == null) {
                throw new BusinessException("Cartão precisa de limite, diaFechamento e diaVencimento.");
            }
            a = Account.cartao(owner, nome, req.moeda(), saldoInicial, instituicao,
                    req.limite(), req.diaFechamento(), req.diaVencimento());
        } else {
            if (temDadosDeCartao) {
                throw new BusinessException("limite, diaFechamento e diaVencimento só valem para contas do tipo CARTAO.");
            }
            a = new Account(owner, nome, req.moeda(), saldoInicial, tipo, instituicao);
        }
        a.setGatinho(req.gatinho() != null ? req.gatinho() : gatinhoLivre(ownerId));
        return AccountResponse.of(accounts.save(a), saldoInicial, saldoInicial);
    }

    @Transactional
    public AccountResponse update(Long ownerId, Long accountId, AccountRequest req) {
        Account a = require(ownerId, accountId);
        String nome = req.nome().trim();
        if (!a.getNome().equalsIgnoreCase(nome) && accounts.existsByOwnerIdAndNomeIgnoreCase(ownerId, nome)) {
            throw new ConflictException("Já existe uma conta chamada \"" + nome + "\".");
        }
        if (req.moeda() != a.getMoeda()) {
            throw new BusinessException("A moeda de uma conta não pode mudar. Crie outra conta.");
        }
        if (req.tipo() != null && req.tipo() != a.getTipo()
                && (req.tipo() == TipoConta.CARTAO || a.getTipo() == TipoConta.CARTAO)) {
            throw new BusinessException("Uma conta não pode virar cartão, nem o contrário. Crie outra.");
        }
        if (a.isCartao() && (req.limite() == null || req.diaFechamento() == null || req.diaVencimento() == null)) {
            throw new BusinessException("Cartão precisa de limite, diaFechamento e diaVencimento.");
        }
        BigDecimal saldoInicial = req.saldoInicial() == null ? BigDecimal.ZERO : req.saldoInicial();
        String instituicao = StringUtils.hasText(req.instituicao()) ? req.instituicao().trim() : null;
        a.atualizar(nome, saldoInicial, instituicao, req.limite(), req.diaFechamento(), req.diaVencimento());
        if (req.gatinho() != null) {
            a.setGatinho(req.gatinho());
        }
        return get(ownerId, accountId);
    }

    /** Troca só o gatinho da conta (1 a 10; o controller já validou). */
    @Transactional
    public AccountResponse trocarGatinho(Long ownerId, Long accountId, int gatinho) {
        require(ownerId, accountId).setGatinho(gatinho);
        return get(ownerId, accountId);
    }

    /**
     * Um gatinho sorteado entre os livres: nem o avatar do dono nem o de outra conta dele.
     * Sem nenhum livre (mais de 9 contas), qualquer um que não seja o avatar.
     */
    int gatinhoLivre(Long ownerId) {
        int avatar = owners.findById(ownerId).map(Owner::getAvatar).orElse(0);
        Set<Integer> usados = new HashSet<>();
        for (Account c : accounts.findByOwnerIdOrderByIdAsc(ownerId)) {
            usados.add(c.getGatinho());
        }
        List<Integer> livres = new ArrayList<>();
        List<Integer> semAvatar = new ArrayList<>();
        for (int g = 1; g <= Owner.AVATARES; g++) {
            if (g == avatar) {
                continue;
            }
            semAvatar.add(g);
            if (!usados.contains(g)) {
                livres.add(g);
            }
        }
        List<Integer> escolha = livres.isEmpty() ? semAvatar : livres;
        return escolha.get(ThreadLocalRandom.current().nextInt(escolha.size()));
    }

    /**
     * Exclui a conta com tudo o que é dela (lançamentos, parcelamentos, assinaturas).
     * Transferências com outras contas somem dos dois lados, senão o dinheiro "apareceria" do nada.
     */
    @Transactional
    public void delete(Long ownerId, Long accountId) {
        Account a = require(ownerId, accountId);
        List<java.util.UUID> transferencias = transactions.transferIdsDaConta(a.getId());
        if (!transferencias.isEmpty()) {
            transactions.apagarTransferencias(transferencias);
        }
        accounts.apagar(a.getId());
    }

    /**
     * "Apagar todos os meus lançamentos e contas": só os do owner. Categorias, potes, patrimônio,
     * o login e o vínculo com o Telegram ficam. Devolve quantas contas foram apagadas.
     */
    @Transactional
    public int apagarTudo(Long ownerId) {
        return accounts.apagarTodasDoOwner(ownerId);
    }

    /** Conta do owner com este nome (sem diferenciar maiúsculas), se houver. */
    @Transactional(readOnly = true)
    public java.util.Optional<Account> porNome(Long ownerId, String nome) {
        return accounts.findByOwnerIdAndNomeIgnoreCase(ownerId, nome);
    }

    /** Conta do owner ligada a esta conta de banco do OFX (BANKID:ACCTID), se houver. */
    @Transactional(readOnly = true)
    public java.util.Optional<Account> porChaveOfx(Long ownerId, String chave) {
        return chave == null ? java.util.Optional.empty() : accounts.findByOwnerIdAndOfxChave(ownerId, chave);
    }

    /** Busca uma conta garantindo que pertence ao owner (senão, 404). */
    @Transactional(readOnly = true)
    public Account require(Long ownerId, Long accountId) {
        return accounts.findByIdAndOwnerId(accountId, ownerId)
                .orElseThrow(() -> new NotFoundException("Conta " + accountId + " não encontrada."));
    }

    /** Saldo de hoje: lançamentos com data futura ainda não contam. */
    @Transactional(readOnly = true)
    public BigDecimal currentBalance(Account a) {
        return a.getSaldoInicial().add(transactions.netMovement(a.getId(), LocalDate.now(clock)));
    }

    /** Saldo com tudo o que já foi lançado, inclusive o futuro (no cartão: o limite comprometido). */
    @Transactional(readOnly = true)
    public BigDecimal committedBalance(Account a) {
        return a.getSaldoInicial().add(transactions.netMovement(a.getId(), SEM_LIMITE));
    }
}
