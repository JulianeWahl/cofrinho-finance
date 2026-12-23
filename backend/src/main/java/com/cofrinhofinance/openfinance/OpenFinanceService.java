package com.cofrinhofinance.openfinance;

import com.cofrinhofinance.common.validacao.Limites;
import com.cofrinhofinance.common.validacao.TextoLimpo;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountService;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.ConflictException;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.config.AppProperties;
import com.cofrinhofinance.importacao.ExtratoLinha;
import com.cofrinhofinance.importacao.ImportService;
import com.cofrinhofinance.owner.OwnerRepository;
import com.cofrinhofinance.patrimonio.InvestimentoService;
import com.cofrinhofinance.transaction.Origem;

/**
 * Open Finance pela Pluggy: você faz login no banco pelo widget (no navegador,
 * direto com a Pluggy; o cofrinho nunca vê a senha), liga cada conta do banco a
 * uma conta do cofrinho e os lançamentos chegam sozinhos, com categoria sugerida
 * e sem duplicar o que você já lançou pelo bot.
 */
@Service
public class OpenFinanceService {

    /** Primeira sincronização: últimos 90 dias. Depois: desde a última, com folga para lançamentos atrasados. */
    static final int DIAS_PRIMEIRA = 90;
    static final int DIAS_FOLGA = 10;

    private final PluggyApi pluggy;
    private final AppProperties.Pluggy config;
    private final BankConnectionRepository conexoes;
    private final OwnerRepository owners;
    private final AccountService accounts;
    private final ImportService importador;
    private final InvestimentoService investimentos;
    private final Clock clock;
    private final ZoneId zona;

    public OpenFinanceService(PluggyApi pluggy, AppProperties props, BankConnectionRepository conexoes,
            OwnerRepository owners, AccountService accounts, ImportService importador,
            InvestimentoService investimentos, Clock clock) {
        this.pluggy = pluggy;
        this.config = props.pluggy();
        this.conexoes = conexoes;
        this.owners = owners;
        this.accounts = accounts;
        this.importador = importador;
        this.investimentos = investimentos;
        this.clock = clock;
        this.zona = props.timezone();
    }

    // -------------------------------------------------------------------- DTOs

    public record ContaBanco(Long id, String nome, String numero, String tipo, String moeda, BigDecimal saldo,
            Long accountId, String accountNome) {
    }

    public record Conexao(Long id, String itemId, String banco, String status, String erro, Instant ultimaSync, List<ContaBanco> contas) {
    }

    public record Status(boolean configurado, boolean includeSandbox, List<Conexao> conexoes) {
    }

    public record ContaSincronizada(String nome, String accountNome, int importadas, int parecidas, int jaExistiam) {
    }

    /**
     * @param investimentos quantos investimentos a conexão tem agora (null se não deu para buscar)
     */
    public record Sincronizacao(int importadas, List<ContaSincronizada> contas, Integer investimentos,
            List<String> avisos) {
    }

    // ---------------------------------------------------------------- operações

    @Transactional(readOnly = true)
    public Status status(Long ownerId) {
        List<Conexao> lista = config.configurado()
                ? conexoes.findByOwnerIdOrderByCriadoEmAsc(ownerId).stream().map(OpenFinanceService::dto).toList()
                : List.of();
        return new Status(config.configurado(), config.includeSandbox(), lista);
    }

    /** Token para abrir o widget; com {@code conexaoId}, reabre o login daquela conexão (ex.: senha mudou). */
    @Transactional(readOnly = true)
    public String connectToken(Long ownerId, Long conexaoId) {
        exigirConfigurado();
        String itemId = conexaoId == null ? null : exigir(ownerId, conexaoId).getItemId();
        return pluggy.connectToken(itemId);
    }

    /** Depois do login no widget: guarda a conexão e as contas que o banco devolveu. */
    @Transactional
    public Conexao registrar(Long ownerId, String itemId) {
        exigirConfigurado();
        PluggyApi.Item item = pluggy.item(itemId);
        BankConnection c = conexoes.findByItemId(itemId).orElse(null);
        if (c != null && !c.getOwner().getId().equals(ownerId)) {
            throw new ConflictException("Esta conexão pertence a outro usuário.");
        }
        if (c == null) {
            c = new BankConnection(owners.getReferenceById(ownerId), item.id(), item.banco(), item.status());
        }
        c.atualizarStatus(item.banco(), item.status(), item.erro());
        atualizarContas(c);
        return dto(conexoes.save(c));
    }

    /** Liga (ou desliga, com {@code accountId} nulo) uma conta do banco a uma conta do cofrinho. */
    @Transactional
    public Conexao ligar(Long ownerId, Long contaBancoId, Long accountId) {
        BankConnection c = conexoes.findByOwnerIdOrderByCriadoEmAsc(ownerId).stream()
                .filter(x -> x.getContas().stream().anyMatch(a -> a.getId().equals(contaBancoId)))
                .findFirst().orElseThrow(() -> new NotFoundException("Conta do banco " + contaBancoId + " não encontrada."));
        BankConnectionAccount alvo = c.getContas().stream().filter(a -> a.getId().equals(contaBancoId)).findFirst()
                .orElseThrow();
        if (accountId == null) {
            alvo.ligar(null);
            return dto(c);
        }
        Account account = accounts.require(ownerId, accountId);
        if (alvo.isCartao() != account.isCartao()) {
            throw new BusinessException(alvo.isCartao()
                    ? "\"" + alvo.getNome() + "\" é um cartão: ligue a um cartão do cofrinho."
                    : "\"" + alvo.getNome() + "\" é uma conta: ligue a uma conta do cofrinho (não a um cartão).");
        }
        if (alvo.getMoeda() != null && !alvo.getMoeda().equalsIgnoreCase(account.getMoeda().name())) {
            throw new BusinessException("\"" + alvo.getNome() + "\" é em " + alvo.getMoeda() + ", mas \""
                    + account.getNome() + "\" é em " + account.getMoeda() + ".");
        }
        boolean emUso = conexoes.findByOwnerIdOrderByCriadoEmAsc(ownerId).stream()
                .flatMap(x -> x.getContas().stream())
                .anyMatch(a -> !a.getId().equals(contaBancoId) && a.getAccount() != null
                        && a.getAccount().getId().equals(accountId));
        if (emUso) {
            throw new ConflictException("\"" + account.getNome() + "\" já recebe lançamentos de outra conta do banco.");
        }
        alvo.ligar(account);
        return dto(c);
    }

    /** Busca os lançamentos novos das contas ligadas e importa os que ainda não estão no cofrinho. */
    @Transactional
    public Sincronizacao sincronizar(Long ownerId, Long conexaoId) {
        BankConnection c = exigir(ownerId, conexaoId); // conexão de outra pessoa: 404 antes de tudo
        exigirConfigurado();
        PluggyApi.Item item = pluggy.item(c.getItemId());
        c.atualizarStatus(item.banco(), item.status(), item.erro());
        atualizarContas(c);

        List<String> avisos = new ArrayList<>();
        if ("LOGIN_ERROR".equals(item.status())) {
            avisos.add("O banco recusou o login. Reconecte para continuar recebendo os lançamentos.");
        } else if ("WAITING_USER_INPUT".equals(item.status())) {
            avisos.add("O banco está pedindo uma confirmação (token). Reconecte para concluir.");
        } else if ("UPDATING".equals(item.status())) {
            avisos.add("A Pluggy ainda está buscando dados no banco; o que chegar depois entra na próxima sincronização.");
        }

        LocalDate hoje = LocalDate.now(clock);
        LocalDate de = c.getUltimaSync() == null ? hoje.minusDays(DIAS_PRIMEIRA)
                : LocalDate.ofInstant(c.getUltimaSync(), zona).minusDays(DIAS_FOLGA);

        List<ContaSincronizada> resultado = new ArrayList<>();
        int total = 0;
        for (BankConnectionAccount conta : c.getContas()) {
            if (conta.getAccount() == null) {
                continue;
            }
            String moedaDaConta = conta.getAccount().getMoeda().name();
            List<PluggyApi.Transaction> vindas = pluggy.transactions(conta.getPluggyAccountId(), de, hoje);
            // lançamento em outra moeda nunca é convertido sem você ver: fica de fora, com aviso
            long outraMoeda = vindas.stream()
                    .filter(t -> t.moeda() != null && !t.moeda().equalsIgnoreCase(moedaDaConta)).count();
            if (outraMoeda > 0) {
                avisos.add(outraMoeda + (outraMoeda == 1 ? " lançamento de \"" : " lançamentos de \"") + conta.getNome()
                        + (outraMoeda == 1 ? "\" veio" : "\" vieram") + " em outra moeda (a conta é em " + moedaDaConta
                        + ") e " + (outraMoeda == 1 ? "ficou" : "ficaram")
                        + " de fora, sem conversão. Se quiser, lance à mão com o valor em " + moedaDaConta + ".");
            }
            List<ExtratoLinha> linhas = vindas.stream()
                    .filter(t -> t.moeda() == null || t.moeda().equalsIgnoreCase(moedaDaConta))
                    .map(OpenFinanceService::linha).filter(java.util.Objects::nonNull).toList();
            ImportService.Automatica r = importador.importarAutomatico(ownerId, conta.getAccount(), linhas, Origem.PLUGGY);
            total += r.importadas();
            resultado.add(new ContaSincronizada(conta.getNome(), conta.getAccount().getNome(), r.importadas(),
                    r.parecidas(), r.jaExistiam()));
        }
        if (resultado.isEmpty()) {
            avisos.add("Nenhuma conta ligada: escolha qual conta do cofrinho recebe cada conta do banco.");
        }
        Integer investidos = sincronizarInvestimentos(ownerId, c, avisos);
        c.sincronizado(Instant.now(clock));
        return new Sincronizacao(total, resultado, investidos, avisos);
    }

    /** Investimentos não dependem de ligar contas: vêm todos. Se a Pluggy falhar aqui, os lançamentos ficam. */
    private Integer sincronizarInvestimentos(Long ownerId, BankConnection c, List<String> avisos) {
        List<PluggyApi.Investment> doBanco;
        try {
            doBanco = pluggy.investments(c.getItemId());
        } catch (BusinessException | NotFoundException e) {
            avisos.add("Não consegui buscar os investimentos agora; os que já estavam aqui ficam como estavam.");
            return null;
        }
        return investimentos.sincronizar(ownerId, c.getId(), doBanco.stream()
                .map(i -> new InvestimentoService.DaPluggy(i.id(), i.nome(), i.tipo(), i.subtipo(), i.moeda(),
                        i.saldo(), i.aplicado(), i.dataAplicacao(), i.vencimento(), i.taxa(), i.status()))
                .toList());
    }

    /** Desconecta na Pluggy e apaga a conexão. Os lançamentos já importados ficam; os investimentos dela, não. */
    @Transactional
    public void excluir(Long ownerId, Long conexaoId) {
        BankConnection c = exigir(ownerId, conexaoId);
        if (config.configurado()) {
            pluggy.delete(c.getItemId());
        }
        investimentos.excluirDaConexao(c.getId());
        conexoes.delete(c);
    }

    // ----------------------------------------------------------------- apoio

    /** Lançamento da Pluggy → linha de extrato (pendentes ficam para depois; o tipo manda no sinal). */
    static ExtratoLinha linha(PluggyApi.Transaction t) {
        if (t.data() == null || t.valor() == null || t.valor().signum() == 0 || "PENDING".equals(t.status())) {
            return null;
        }
        BigDecimal v = t.valor().abs().setScale(2, java.math.RoundingMode.HALF_UP);
        boolean saiu = t.tipo() == null ? t.valor().signum() < 0 : "DEBIT".equals(t.tipo());
        String desc = TextoLimpo.limpar(t.descricao());
        if (desc == null || desc.isEmpty()) {
            desc = "Lançamento do banco";
        }
        // a tela mostra até 140 caracteres; o original (até 500) fica guardado
        return new ExtratoLinha("pluggy:" + t.id(), t.data(), saiu ? v.negate() : v,
                Limites.limitar(desc, Limites.DESCRICAO_ORIGINAL));
    }

    private void atualizarContas(BankConnection c) {
        Map<String, BankConnectionAccount> existentes = c.getContas().stream()
                .collect(Collectors.toMap(BankConnectionAccount::getPluggyAccountId, Function.identity()));
        for (PluggyApi.Account a : pluggy.accounts(c.getItemId())) {
            BankConnectionAccount conta = existentes.get(a.id());
            if (conta == null) {
                conta = new BankConnectionAccount(c, a.id());
                c.getContas().add(conta);
            }
            conta.atualizar(a.nome() == null ? "Conta" : a.nome(), a.numero(),
                    "CREDIT".equals(a.tipo()) ? "CREDIT" : "BANK", a.moeda(), a.saldo());
        }
    }

    private void exigirConfigurado() {
        if (!config.configurado()) {
            throw new BusinessException("A conexão com bancos não está configurada neste servidor.");
        }
    }

    private BankConnection exigir(Long ownerId, Long conexaoId) {
        return conexoes.findByIdAndOwnerId(conexaoId, ownerId)
                .orElseThrow(() -> new NotFoundException("Conexão " + conexaoId + " não encontrada."));
    }

    private static Conexao dto(BankConnection c) {
        return new Conexao(c.getId(), c.getItemId(), c.getBanco(), c.getStatus(), c.getErro(), c.getUltimaSync(),
                c.getContas().stream().map(a -> new ContaBanco(a.getId(), a.getNome(), a.getNumero(), a.getTipo(),
                        a.getMoeda(), a.getSaldo(),
                        a.getAccount() == null ? null : a.getAccount().getId(),
                        a.getAccount() == null ? null : a.getAccount().getNome())).toList());
    }
}
