package com.cofrinhofinance.importacao;

import com.cofrinhofinance.common.validacao.Limites;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountRequest;
import com.cofrinhofinance.account.AccountService;
import com.cofrinhofinance.account.TipoConta;
import com.cofrinhofinance.category.Category;
import com.cofrinhofinance.category.CategoryRepository;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.Texto;
import com.cofrinhofinance.common.Tipo;
import com.cofrinhofinance.importacao.ImportDtos.AjusteSaldo;
import com.cofrinhofinance.importacao.ImportDtos.Arquivo;
import com.cofrinhofinance.importacao.ImportDtos.ConfirmarRequest;
import com.cofrinhofinance.importacao.ImportDtos.ItemImportar;
import com.cofrinhofinance.importacao.ImportDtos.ItemPrevia;
import com.cofrinhofinance.importacao.ImportDtos.NovaConta;
import com.cofrinhofinance.importacao.ImportDtos.OutroLado;
import com.cofrinhofinance.importacao.ImportDtos.ParcelaImportar;
import com.cofrinhofinance.importacao.ImportDtos.ParcelaPrevia;
import com.cofrinhofinance.importacao.ImportDtos.Parecido;
import com.cofrinhofinance.owner.OwnerRepository;
import com.cofrinhofinance.importacao.ImportDtos.Previa;
import com.cofrinhofinance.importacao.ImportDtos.Resultado;
import com.cofrinhofinance.importacao.ImportDtos.Resumo;
import com.cofrinhofinance.importacao.ImportDtos.Status;
import com.cofrinhofinance.installment.InstallmentService;
import com.cofrinhofinance.recurring.SubscriptionDtos.SubscriptionResponse;
import com.cofrinhofinance.recurring.SubscriptionService;
import com.cofrinhofinance.transaction.Origem;
import com.cofrinhofinance.transaction.Transaction;
import com.cofrinhofinance.transaction.TransactionRepository;
import com.cofrinhofinance.transaction.TransactionService;

/**
 * Importação de extratos em duas etapas: a prévia não grava nada (mostra o que
 * é novo, o que já existe, o que é transferência ou parcela e a categoria sugerida);
 * a confirmação grava só o que você escolheu. Reimportar o mesmo extrato não duplica
 * (id externo único por conta), nem o mesmo extrato exportado em outro formato.
 */
@Service
public class ImportService {

    /** Quanto tempo de histórico ensina as sugestões de categoria. */
    private static final int MESES_HISTORICO = 18;
    /** Janela para achar o mesmo lançamento registrado à mão (o banco às vezes lança no dia seguinte). */
    private static final int DIAS_PARECIDO = 3;
    /** Janela para achar o outro lado de uma transferência (pagamento de fatura pode levar uns dias). */
    private static final int DIAS_TRANSFERENCIA = 5;

    private final AccountService accounts;
    private final CategoryRepository categories;
    private final TransactionRepository transactions;
    private final TransactionService transactionService;
    private final InstallmentService installments;
    private final SubscriptionService subscriptions;
    private final OwnerRepository owners;
    private final Clock clock;

    public ImportService(AccountService accounts, CategoryRepository categories, TransactionRepository transactions,
            TransactionService transactionService, InstallmentService installments, SubscriptionService subscriptions,
            OwnerRepository owners, Clock clock) {
        this.accounts = accounts;
        this.categories = categories;
        this.transactions = transactions;
        this.transactionService = transactionService;
        this.installments = installments;
        this.subscriptions = subscriptions;
        this.owners = owners;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Previa previaOfx(Long ownerId, Long accountId, byte[] arquivo) {
        Account account = accounts.require(ownerId, accountId);
        OfxParser.OfxExtrato ofx = OfxParser.parse(arquivo);
        Arquivo info = info(ofx);

        List<String> avisos = new ArrayList<>();
        if (ofx.cartao() && !account.isCartao()) {
            throw new BusinessException("Este arquivo é a fatura de um cartão, e \"" + account.getNome()
                    + "\" não é um cartão. Importe sem escolher a conta que eu crio o cartão, ou escolha o cartão.");
        }
        if (!ofx.cartao() && account.isCartao()) {
            throw new BusinessException("Este arquivo é o extrato de uma conta, e \"" + account.getNome()
                    + "\" é um cartão. Escolha a conta certa ou importe sem escolher.");
        }
        if (ofx.chave() != null && account.getOfxChave() != null && !ofx.chave().equals(account.getOfxChave())) {
            avisos.add("Este extrato é de outra conta do banco (não da que já foi importada em \""
                    + account.getNome() + "\"). Confira se escolheu a conta certa.");
        }
        if (ofx.moeda() != null && !ofx.moeda().equalsIgnoreCase(account.getMoeda().name())) {
            avisos.add("O extrato está em " + ofx.moeda() + ", mas a conta \"" + account.getNome() + "\" é em "
                    + account.getMoeda() + ". Confira se escolheu a conta certa.");
        }
        if (ofx.linhas().isEmpty()) {
            avisos.add("O arquivo não tem lançamentos no período.");
        }
        return previa(ownerId, account, ofx.linhas(), info, avisos);
    }

    private static final Map<Moeda, String> NOME_MOEDA = Map.of(Moeda.BRL, "real", Moeda.EUR, "euro", Moeda.USD, "dólar");

    @Transactional(readOnly = true)
    public Previa previaOfxContaDoArquivo(Long ownerId, byte[] arquivo) {
        return previaOfxContaDoArquivo(ownerId, arquivo, null);
    }

    /**
     * OFX sem conta escolhida. A conta é identificada pelo banco e número dela no arquivo
     * (BANKID + ACCTID), nunca pelo nome: o mesmo banco pode se chamar "Nubank" num arquivo
     * e "NU PAGAMENTOS" no outro. Achou: usa ela. Não achou: a prévia diz qual conta vai ser
     * criada ao confirmar, na moeda do arquivo (CURDEF); o nome é só uma sugestão. Fatura de
     * cartão cria um cartão (nome tirado do nome do arquivo, quando ele diz algo). Nada é gravado aqui.
     */
    @Transactional(readOnly = true)
    public Previa previaOfxContaDoArquivo(Long ownerId, byte[] arquivo, String nomeArquivo) {
        OfxParser.OfxExtrato ofx = OfxParser.parse(arquivo);
        Arquivo info = info(ofx);
        List<String> avisos = new ArrayList<>();
        if (ofx.linhas().isEmpty()) {
            avisos.add("O arquivo não tem lançamentos no período.");
        }
        Moeda moedaDoArquivo = ofx.moeda() == null ? null : Moeda.de(ofx.moeda()).orElseThrow(() -> new BusinessException(
                "O extrato está em " + ofx.moeda() + ". O cofrinho aceita BRL, EUR e USD."));

        Account conhecida = accounts.porChaveOfx(ownerId, ofx.chave()).orElse(null);
        if (conhecida != null && conhecida.isCartao() == ofx.cartao()) {
            if (moedaDoArquivo != null && moedaDoArquivo != conhecida.getMoeda()) {
                avisos.add("O extrato está em " + moedaDoArquivo + ", mas a conta \"" + conhecida.getNome() + "\" é em "
                        + conhecida.getMoeda() + ". Confira o arquivo.");
            }
            return previa(ownerId, conhecida, ofx.linhas(), info, avisos);
        }
        Moeda moeda = moedaDoArquivo == null ? Moeda.BRL : moedaDoArquivo;
        if (moedaDoArquivo == null) {
            avisos.add("O arquivo não diz a moeda, então considerei reais. Se não for, escolha a conta na lista.");
        }
        String instituicao = ofx.banco() != null && !ofx.banco().chars().allMatch(Character::isDigit)
                ? limitar(ofx.banco(), 60) : null;
        String nome;
        if (ofx.cartao()) {
            String doArquivo = nomeDoCartao(nomeArquivo);
            nome = limitar(doArquivo != null ? doArquivo : "Cartão" + (instituicao != null ? " " + instituicao : ""), 60);
        } else {
            nome = limitar("Conta em " + NOME_MOEDA.get(moeda) + (instituicao != null ? " " + instituicao : ""), 60);
        }
        if (accounts.porNome(ownerId, nome).isPresent()) {
            nome = nomeLivre(ownerId, nome);
        }
        BigDecimal saldoInicial = saldoInicial(ofx);
        NovaConta nova;
        if (ofx.cartao()) {
            short[] dias = diasDaFatura(ofx);
            nova = new NovaConta(nome, moeda, saldoInicial, instituicao, ofx.chave(), TipoConta.CARTAO, null,
                    dias[0] == 0 ? null : dias[0], dias[1] == 0 ? null : dias[1]);
        } else {
            nova = new NovaConta(nome, moeda, saldoInicial, instituicao, ofx.chave());
        }
        Itens r = itens(ownerId, null, ofx.cartao(), ofx.linhas(), info);
        return new Previa(null, nome, moeda, ofx.cartao(), info, avisos, null, r.resumo(), r.itens(), nova);
    }

    /** Saldo inicial: o que faz o saldo do cofrinho bater com o do banco na data do extrato. */
    private static BigDecimal saldoInicial(OfxParser.OfxExtrato ofx) {
        if (ofx.saldo() == null || ofx.saldoEm() == null) {
            return BigDecimal.ZERO;
        }
        BigDecimal movimento = ofx.linhas().stream().filter(l -> !l.data().isAfter(ofx.saldoEm()))
                .map(ExtratoLinha::valor).reduce(BigDecimal.ZERO, BigDecimal::add);
        return ofx.saldo().subtract(movimento);
    }

    /**
     * Fechamento e vencimento sugeridos pela fatura. O saldo da fatura vem com a data do vencimento
     * (DTASOF depois da última compra); o fechamento costuma ser uns 10 dias antes. Sem isso, {0, 0}.
     */
    static short[] diasDaFatura(OfxParser.OfxExtrato ofx) {
        LocalDate ultima = ofx.linhas().stream().map(ExtratoLinha::data).max(LocalDate::compareTo).orElse(ofx.fim());
        LocalDate venc = ofx.saldoEm();
        if (venc == null || ultima == null || !venc.isAfter(ultima)) {
            return new short[] {0, 0};
        }
        return new short[] {(short) venc.minusDays(10).getDayOfMonth(), (short) venc.getDayOfMonth()};
    }

    /**
     * "OUROCARD_FACIL_VISA-Nov_26.ofx" → "Ourocard Facil Visa". Nomes genéricos ("extrato",
     * "fatura (1)") não servem: devolve null e o nome vem do banco.
     */
    static String nomeDoCartao(String nomeArquivo) {
        if (nomeArquivo == null) {
            return null;
        }
        String s = nomeArquivo.replaceAll("(?i)\\.ofx$", "").replaceAll("[\\\\/]", " ");
        int traco = s.indexOf('-');
        if (traco > 0) {
            s = s.substring(0, traco);
        }
        s = s.replaceAll("[_.]+", " ").replaceAll("\\(\\d+\\)", " ").replaceAll("\\d+", " ")
                .replaceAll("\\s+", " ").strip();
        String n = Texto.normalize(s);
        if (s.length() < 3 || n.startsWith("extrato")
                || n.matches("(fatura|fatura do cartao|cartao|cartao de credito|ofx|export|download|arquivo)")) {
            return null;
        }
        StringBuilder out = new StringBuilder();
        for (String p : s.split(" ")) {
            if (!p.isEmpty()) {
                out.append(out.isEmpty() ? "" : " ").append(p.substring(0, 1).toUpperCase(Locale.ROOT))
                        .append(p.substring(1).toLowerCase(Locale.ROOT));
            }
        }
        return out.toString();
    }

    private static Arquivo info(OfxParser.OfxExtrato ofx) {
        return new Arquivo(ofx.banco(), ofx.conta(), ofx.chave(), ofx.moeda(), ofx.cartao(), ofx.inicio(),
                ofx.fim(), ofx.saldo(), dataDoSaldo(ofx));
    }

    /**
     * Dia em que o saldo do banco vale para comparar. Na fatura do cartão o banco põe a data do
     * vencimento, mas o valor é o da fatura fechada: as parcelas previstas entre o fechamento e o
     * vencimento ainda não estão nele. Então o cartão compara no fim do período da fatura.
     */
    static LocalDate dataDoSaldo(OfxParser.OfxExtrato ofx) {
        if (ofx.cartao() && ofx.fim() != null && ofx.saldoEm() != null && ofx.fim().isBefore(ofx.saldoEm())) {
            return ofx.fim();
        }
        return ofx.saldoEm();
    }

    private static String limitar(String s, int max) {
        String t = s.strip();
        return t.length() <= max ? t : t.substring(0, max).strip();
    }

    /** "Conta em euro" ocupado por outra moeda ou tipo: "Conta em euro 2", "3"... */
    private String nomeLivre(Long ownerId, String base) {
        for (int i = 2; ; i++) {
            String nome = limitar(base, 57) + " " + i;
            if (accounts.porNome(ownerId, nome).isEmpty()) {
                return nome;
            }
        }
    }

    /** Prévia de linhas já lidas (OFX ou Open Finance). */
    @Transactional(readOnly = true)
    public Previa previa(Long ownerId, Account account, List<ExtratoLinha> linhas, Arquivo info, List<String> avisos) {
        Itens r = itens(ownerId, account, account.isCartao(), linhas, info);
        BigDecimal saldoCofrinho = null;
        if (info != null && info.saldoBanco() != null && info.saldoEm() != null) {
            BigDecimal novos = r.itens().stream()
                    .filter(i -> i.status() == Status.NOVO && !dataNoCofrinho(i).isAfter(info.saldoEm()))
                    // a parcela prevista já está no saldo: só entra a diferença para o valor do banco
                    .map(i -> {
                        BigDecimal v = i.parcela() != null && i.parcela().valorPrevisto() != null
                                ? i.valor().subtract(i.parcela().valorPrevisto()) : i.valor();
                        return i.tipo() == Tipo.RECEITA ? v : v.negate();
                    })
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            saldoCofrinho = saldoEm(account, info.saldoEm()).add(novos);
        }
        return new Previa(account.getId(), account.getNome(), account.getMoeda(), account.isCartao(), info, avisos,
                saldoCofrinho, r.resumo(), r.itens(), null);
    }

    /** Onde o lançamento vai cair: a parcela n fica n − 1 meses depois da compra. */
    private static LocalDate dataNoCofrinho(ItemPrevia i) {
        if (i.parcela() != null && i.parcela().dataCompra() != null) {
            return i.parcela().dataCompra().plusMonths(i.parcela().numero() - 1L);
        }
        return i.data();
    }

    private record Itens(List<ItemPrevia> itens, Resumo resumo) {
    }

    /**
     * Monta os itens da prévia. {@code account} null: conta que ainda vai ser criada (tudo é novo,
     * mas transferências com as suas outras contas já são reconhecidas).
     */
    private Itens itens(Long ownerId, Account account, boolean cartao, List<ExtratoLinha> linhas, Arquivo info) {
        CategorySuggester sugestor = sugestor(ownerId);
        Map<Long, String> icones = new HashMap<>();
        categories.findByOwnerIdOrderByTipoAscNomeAsc(ownerId).forEach(c -> icones.put(c.getId(), c.getIcone()));
        Set<String> idsDoArquivo = linhas.stream().map(ExtratoLinha::idExterno).collect(Collectors.toSet());
        Set<String> existentes = account == null || linhas.isEmpty() ? Set.of()
                : new HashSet<>(transactions.idsExternosExistentes(account.getId(), idsDoArquivo));
        List<Transaction> manuais = account == null ? List.of() : candidatosAParecido(account, linhas);
        // mesmo extrato em outro formato: o banco às vezes troca o FITID de algumas linhas
        List<Transaction> orfas = account == null || existentes.isEmpty() || linhas.isEmpty() ? List.of()
                : orfas(account, linhas, info, idsDoArquivo);
        LocalDate fim = info != null && info.fim() != null ? info.fim()
                : linhas.stream().map(ExtratoLinha::data).max(LocalDate::compareTo).orElse(LocalDate.now(clock));
        Set<Long> usados = new HashSet<>();
        String titular = owners.findById(ownerId).map(com.cofrinhofinance.owner.Owner::getNome).orElse(null);

        List<ItemPrevia> itens = new ArrayList<>();
        for (ExtratoLinha l : linhas.stream().sorted(Comparator.comparing(ExtratoLinha::data).reversed()).toList()) {
            Tipo tipo = l.valor().signum() < 0 ? Tipo.DESPESA : Tipo.RECEITA;
            BigDecimal valor = l.valor().abs();
            CategorySuggester.Sugestao s = sugestor.sugerir(l.descricao(), tipo);
            Status status = Status.NOVO;
            Parecido parecido = null;

            ParcelaPrevia parcela = null;
            LeitorDescricao.Parcela p = tipo == Tipo.DESPESA ? LeitorDescricao.parcela(l.descricao(), cartao) : null;
            if (p != null) {
                LocalDate compra = dataDaCompra(l.data(), p.numero(), fim);
                Map<Integer, Transaction> doPlano = account == null ? null
                        : installments.parcelasDaCompra(account.getId(), p.base(), p.total(), compra).orElse(null);
                Transaction prevista = doPlano == null ? null : doPlano.get(p.numero());
                parcela = new ParcelaPrevia(p.numero(), p.total(), Limites.cortarDescricao(p.base()), compra,
                        prevista != null && prevista.getIdExterno() == null,
                        prevista != null && prevista.getIdExterno() == null ? prevista.getValor() : null);
                if (prevista != null && prevista.getIdExterno() != null && !existentes.contains(l.idExterno())) {
                    status = Status.JA_IMPORTADO;   // a mesma parcela, com outro FITID na fatura seguinte
                }
            }
            if (existentes.contains(l.idExterno())) {
                status = Status.JA_IMPORTADO;
            } else if (status == Status.NOVO && parcela == null) {
                Transaction m = parecido(orfas, usados, l.data(), tipo, valor, 0);
                if (m == null) {
                    m = parecido(manuais, usados, l.data(), tipo, valor, DIAS_PARECIDO);
                }
                if (m != null) {
                    status = Status.PARECIDO;
                    parecido = new Parecido(m.getId(), m.getDescricao(), m.getData(), m.getOrigem().name());
                }
            }

            LeitorDescricao.Transferencia tr = parcela == null
                    ? LeitorDescricao.transferencia(l.descricao(), l.tipoBanco(), cartao, tipo) : null;
            OutroLado outro = null;
            if (status == Status.NOVO && parcela == null && (tr != null || LeitorDescricao.podeSerEntreContas(l.descricao()))) {
                Transaction t = outroLado(ownerId, account, tipo, valor, l.data(), usados, tr != null);
                if (t != null) {
                    outro = new OutroLado(t.getId(), t.getAccount().getId(), t.getAccount().getNome(), t.getData());
                    if (tr == null) {
                        tr = LeitorDescricao.Transferencia.ENTRE_CONTAS;
                    }
                }
            }
            // sem par numa conta sua: só sai dos gastos se for claramente para o próprio titular.
            // Pix para outra pessoa é gasto (ou entrada) normal; a pessoa pode marcar na prévia.
            if (tr == null && parcela == null && !cartao && LeitorDescricao.paraOProprioTitular(l.descricao(), titular)) {
                tr = LeitorDescricao.Transferencia.ENTRE_CONTAS;
            }
            String transferencia = tr == null ? null : tr.texto;
            itens.add(new ItemPrevia(l.idExterno(), l.data(), valor, tipo, Limites.cortarDescricao(l.descricao()),
                    s.categoria() == null ? null : s.categoria().id(),
                    s.categoria() == null ? null : s.categoria().nome(),
                    s.categoria() == null ? null : icones.get(s.categoria().id()),
                    s.motivo(), status, parecido, transferencia != null, original(l.descricao()), transferencia, outro,
                    parcela));
        }
        Resumo resumo = new Resumo(
                (int) itens.stream().filter(i -> i.status() == Status.NOVO).count(),
                (int) itens.stream().filter(i -> i.status() == Status.JA_IMPORTADO).count(),
                (int) itens.stream().filter(i -> i.status() == Status.PARECIDO).count(),
                soma(itens, Tipo.RECEITA), soma(itens, Tipo.DESPESA));
        return new Itens(itens, resumo);
    }

    /**
     * Data da compra de uma parcela. Alguns bancos (o Banco do Brasil, por exemplo) repetem a data da
     * compra em todas as parcelas; outros põem a data da cobrança. Se a data + (n − 1) meses passa
     * muito do fim do extrato, a data é da cobrança e a compra foi n − 1 meses antes.
     */
    static LocalDate dataDaCompra(LocalDate data, int numero, LocalDate fimDoExtrato) {
        if (numero <= 1) {
            return data;
        }
        return data.plusMonths(numero - 1L).isAfter(fimDoExtrato.plusDays(35)) ? data.minusMonths(numero - 1L) : data;
    }

    /**
     * O outro lado de uma transferência numa conta sua: tipo oposto, mesmo valor, até 5 dias de
     * diferença. Sem a descrição dizer que é transferência, os dois lados precisam parecer Pix,
     * TED ou pagamento (senão um gasto e uma receita de mesmo valor virariam transferência).
     */
    private Transaction outroLado(Long ownerId, Account account, Tipo tipo, BigDecimal valor, LocalDate data,
            Set<Long> usados, boolean descricaoDiz) {
        Tipo oposto = tipo == Tipo.DESPESA ? Tipo.RECEITA : Tipo.DESPESA;
        Moeda moeda = account == null ? null : account.getMoeda();
        Transaction melhor = null;
        long melhorDist = Long.MAX_VALUE;
        for (Transaction t : transactions.candidatosATransferencia(ownerId, account == null ? -1L : account.getId(),
                oposto, valor, data.minusDays(DIAS_TRANSFERENCIA), data.plusDays(DIAS_TRANSFERENCIA))) {
            if (usados.contains(t.getId()) || moeda != null && t.getAccount().getMoeda() != moeda) {
                continue;
            }
            boolean outroDiz = t.isOculta() || LeitorDescricao.podeSerEntreContas(t.getDescricao());
            if (!outroDiz && !descricaoDiz) {
                continue;
            }
            long dist = Math.abs(t.getData().toEpochDay() - data.toEpochDay());
            if (dist < melhorDist) {
                melhor = t;
                melhorDist = dist;
            }
        }
        if (melhor != null) {
            usados.add(melhor.getId());
        }
        return melhor;
    }

    @Transactional
    public Resultado confirmar(Long ownerId, ConfirmarRequest req, Origem origem) {
        if ((req.accountId() == null) == (req.novaConta() == null)) {
            throw new BusinessException("Escolha uma conta ou deixe o arquivo criar uma.");
        }
        Account account;
        if (req.accountId() != null) {
            account = accounts.require(ownerId, req.accountId());
        } else {
            NovaConta n = req.novaConta();
            TipoConta tipo = n.tipo() == null ? TipoConta.CORRENTE : n.tipo();
            if (tipo == TipoConta.CARTAO && (n.limite() == null || n.diaFechamento() == null || n.diaVencimento() == null)) {
                throw new BusinessException("Para criar o cartão, informe o limite, o dia do fechamento e o do vencimento.");
            }
            Long id = accounts.create(ownerId, new AccountRequest(n.nome(), n.moeda(), n.saldoInicial(), tipo,
                    n.instituicao(), tipo == TipoConta.CARTAO ? n.limite() : null,
                    tipo == TipoConta.CARTAO ? n.diaFechamento() : null,
                    tipo == TipoConta.CARTAO ? n.diaVencimento() : null)).id();
            account = accounts.require(ownerId, id);
        }
        // liga a conta à conta do banco do arquivo: da próxima vez, o OFX cai aqui sozinho
        String chave = req.novaConta() != null ? req.novaConta().chaveOfx() : req.chaveOfx();
        if (origem == Origem.OFX && chave != null && account.getOfxChave() == null
                && accounts.porChaveOfx(ownerId, chave).isEmpty()) {
            account.setOfxChave(chave);
        }
        String prefixo = origem == Origem.OFX ? "ofx:" : "pluggy:";
        Map<Long, Category> cats = categories.findByIdInAndOwnerId(
                req.itens().stream().map(ItemImportar::categoryId).collect(Collectors.toSet()), ownerId)
                .stream().collect(Collectors.toMap(Category::getId, Function.identity()));
        Set<String> vistos = new HashSet<>();
        Set<Long> ligados = new HashSet<>();
        int importadas = 0;
        int jaExistiam = 0;
        int ligadas = 0;
        int transferencias = 0;
        Set<String> planos = new HashSet<>();
        for (ItemImportar i : req.itens()) {
            if (!i.idExterno().startsWith(prefixo)) {
                throw new BusinessException("Lançamento \"" + i.descricao() + "\" não veio deste tipo de importação.");
            }
            Category c = cats.get(i.categoryId());
            if (c == null) {
                throw new BusinessException("Categoria " + i.categoryId() + " não encontrada.");
            }
            if (!vistos.add(i.idExterno())) {
                continue;
            }
            Transaction t;
            ParcelaImportar p = i.parcela();
            if (p != null && i.tipo() == Tipo.DESPESA) {
                if (p.numero() > p.total()) {
                    throw new BusinessException("Parcela " + p.numero() + " de " + p.total() + " não existe.");
                }
                t = installments.importarParcela(account, c, p.base(), p.numero(), p.total(), p.dataCompra(),
                        i.valor(), i.idExterno(), i.descricaoOriginal(), origem);
                if (t != null) {
                    planos.add(t.getInstallmentPlan().getId().toString());
                }
            } else {
                t = transactionService.importar(account, c, i.tipo(), i.valor(), i.descricao(),
                        i.descricaoOriginal(), i.data(), origem, i.idExterno(), Boolean.TRUE.equals(i.oculta()));
            }
            if (t == null) {
                jaExistiam++;
                continue;
            }
            importadas++;
            if (i.outroLadoId() != null && p == null && ligados.add(i.outroLadoId()) && ligar(ownerId, t, i.outroLadoId())) {
                transferencias++;
            } else if (t.getRecurringPayment() != null) {
                ligadas++;
            }
        }
        BigDecimal saldoCofrinho = req.saldoBanco() != null && req.saldoEm() != null
                ? saldoEm(account, req.saldoEm()) : null;
        List<SubscriptionResponse> novas = importadas == 0 ? List.of() : subscriptions.detect(ownerId).criadas();
        return new Resultado(importadas, jaExistiam, ligadas, account.getId(), account.getNome(), account.getMoeda(),
                account.isCartao(),
                transferencias, planos.size(), req.saldoBanco(), req.saldoEm(), saldoCofrinho, novas);
    }

    /**
     * Liga o lançamento importado ao outro lado (de outra conta sua) numa transferência.
     * Confere de novo: outra conta do mesmo owner, tipo oposto, mesmo valor, ainda livre.
     */
    private boolean ligar(Long ownerId, Transaction importado, Long outroId) {
        Transaction outro = transactions.findByIdAndAccountOwnerId(outroId, ownerId).orElse(null);
        if (outro == null || outro.isTransferencia() || importado.isTransferencia()
                || outro.getInstallmentPlan() != null
                || outro.getAccount().getId().equals(importado.getAccount().getId())
                || outro.getTipo() == importado.getTipo() || outro.getValor().compareTo(importado.getValor()) != 0) {
            return false;
        }
        if (importado.getRecurringPayment() != null) {
            importado.vincularAssinatura(null);
        }
        UUID id = UUID.randomUUID();
        importado.ligarTransferencia(id);
        outro.ligarTransferencia(id);
        return true;
    }

    /** Saldo da conta no cofrinho no fim do dia {@code data}. */
    private BigDecimal saldoEm(Account account, LocalDate data) {
        return account.getSaldoInicial().add(transactions.netMovement(account.getId(), data));
    }

    /**
     * "Ajustar saldo": um lançamento fora dos gastos e das receitas, no dia do saldo do banco,
     * com a diferença. Depois dele, o saldo do cofrinho nesse dia é o do banco.
     */
    @Transactional
    public AjusteSaldo ajustarSaldo(Long ownerId, ImportDtos.AjusteSaldoRequest req) {
        Account account = accounts.require(ownerId, req.accountId());
        BigDecimal diferenca = req.saldoBanco().subtract(saldoEm(account, req.data()));
        if (diferenca.signum() == 0) {
            throw new BusinessException("O saldo já bate com o do banco.");
        }
        Tipo tipo = diferenca.signum() > 0 ? Tipo.RECEITA : Tipo.DESPESA;
        Category outros = categories.findByOwnerIdOrderByTipoAscNomeAsc(ownerId).stream()
                .filter(c -> c.getTipo() == tipo && c.getParent() == null && "outros".equals(Texto.normalize(c.getNome())))
                .findFirst()
                .or(() -> categories.findByOwnerIdOrderByTipoAscNomeAsc(ownerId).stream()
                        .filter(c -> c.getTipo() == tipo).findFirst())
                .orElseThrow(() -> new BusinessException("Crie uma categoria de " + tipo + " para ajustar o saldo."));
        Transaction t = new Transaction(account, outros, tipo, diferenca.abs(), "Ajuste de saldo", req.data());
        t.setOculta(true);
        transactions.save(t);
        return new AjusteSaldo(diferenca, saldoEm(account, req.data()));
    }

    /** Resultado de uma importação automática (Open Finance). */
    public record Automatica(int importadas, int parecidas, int jaExistiam) {
    }

    /**
     * Importa sem revisão: só o que é NOVO, com a categoria sugerida. O que parece
     * já ter sido lançado à mão (mesmo valor, data próxima) fica de fora, para não duplicar.
     * Transferências entram fora dos gastos e são ligadas ao outro lado quando ele já está aqui.
     */
    @Transactional
    public Automatica importarAutomatico(Long ownerId, Account account, List<ExtratoLinha> linhas, Origem origem) {
        Previa p = previa(ownerId, account, linhas, null, new ArrayList<>());
        Map<Long, Category> cats = categories.findByIdInAndOwnerId(p.itens().stream().map(ItemPrevia::categoryId)
                        .filter(java.util.Objects::nonNull).collect(Collectors.toSet()), ownerId)
                .stream().collect(Collectors.toMap(Category::getId, Function.identity()));
        int importadas = 0;
        for (ItemPrevia i : p.itens()) {
            Category c = i.categoryId() == null ? null : cats.get(i.categoryId());
            if (i.status() != Status.NOVO || c == null) {
                continue;
            }
            Transaction t = i.parcela() != null && i.tipo() == Tipo.DESPESA
                    ? installments.importarParcela(account, c, i.parcela().base(), i.parcela().numero(),
                            i.parcela().total(), i.parcela().dataCompra(), i.valor(), i.idExterno(),
                            i.descricaoOriginal(), origem)
                    : transactionService.importar(account, c, i.tipo(), i.valor(), i.descricao(),
                            i.descricaoOriginal(), i.data(), origem, i.idExterno(), i.oculta());
            if (t != null) {
                importadas++;
                if (i.outroLado() != null && i.parcela() == null) {
                    ligar(ownerId, t, i.outroLado().id());
                }
            }
        }
        return new Automatica(importadas, p.resumo().parecidos(), p.resumo().jaImportados());
    }

    /** O texto inteiro só vai junto quando a descrição exibida foi cortada. */
    private static String original(String descricao) {
        return descricao != null && descricao.length() > Limites.DESCRICAO ? descricao : null;
    }

    private CategorySuggester sugestor(Long ownerId) {
        List<CategorySuggester.Cat> cats = categories.findByOwnerIdOrderByTipoAscNomeAsc(ownerId).stream()
                .map(c -> new CategorySuggester.Cat(c.getId(), c.getNome(), c.getTipo())).toList();
        List<CategorySuggester.Historico> hist = transactions
                .historicoDeCategorias(ownerId, LocalDate.now(clock).minusMonths(MESES_HISTORICO)).stream()
                .map(r -> new CategorySuggester.Historico((String) r[0], (Long) r[1], (Tipo) r[2])).toList();
        return new CategorySuggester(cats, hist);
    }

    /** Lançamentos sem id externo (à mão ou pelo bot) no período do extrato. Parcelas previstas ficam de fora. */
    private List<Transaction> candidatosAParecido(Account account, List<ExtratoLinha> linhas) {
        if (linhas.isEmpty()) {
            return List.of();
        }
        LocalDate de = linhas.stream().map(ExtratoLinha::data).min(LocalDate::compareTo).orElseThrow();
        LocalDate ate = linhas.stream().map(ExtratoLinha::data).max(LocalDate::compareTo).orElseThrow();
        return transactions.findByAccountIdAndDataBetweenOrderByDataDescIdDesc(account.getId(),
                de.minusDays(DIAS_PARECIDO), ate.plusDays(DIAS_PARECIDO)).stream()
                .filter(t -> t.getIdExterno() == null && t.getTransferId() == null && t.getInstallmentPlan() == null)
                .toList();
    }

    /**
     * Já importados de um OFX desta conta, no período do arquivo, cujo FITID não está no arquivo.
     * Se o arquivo cobre o período e não tem esse FITID, a linha de mesma data e valor é a mesma
     * (exportada em outro formato, com outro identificador). Parcelas ficam de fora: cada uma tem
     * a data da compra e o mesmo valor, e são reconhecidas pelo parcelamento.
     */
    private List<Transaction> orfas(Account account, List<ExtratoLinha> linhas, Arquivo info, Set<String> idsDoArquivo) {
        LocalDate de = info != null && info.inicio() != null ? info.inicio()
                : linhas.stream().map(ExtratoLinha::data).min(LocalDate::compareTo).orElseThrow();
        LocalDate ate = info != null && info.fim() != null ? info.fim()
                : linhas.stream().map(ExtratoLinha::data).max(LocalDate::compareTo).orElseThrow();
        String prefixo = linhas.getFirst().idExterno().startsWith("pluggy:") ? "pluggy:" : "ofx:";
        return transactions.importadosNoPeriodo(account.getId(), prefixo, de, ate).stream()
                .filter(t -> !idsDoArquivo.contains(t.getIdExterno()) && t.getInstallmentPlan() == null)
                .toList();
    }

    /** Mesmo tipo e valor, data a até {@code dias}; cada lançamento casa com uma linha só (o mais próximo). */
    private static Transaction parecido(List<Transaction> candidatos, Set<Long> usados, LocalDate data, Tipo tipo,
            BigDecimal valor, int dias) {
        Transaction melhor = null;
        long melhorDist = Long.MAX_VALUE;
        for (Transaction t : candidatos) {
            if (usados.contains(t.getId()) || t.getTipo() != tipo || t.getValor().compareTo(valor) != 0) {
                continue;
            }
            long dist = Math.abs(t.getData().toEpochDay() - data.toEpochDay());
            if (dist <= dias && dist < melhorDist) {
                melhor = t;
                melhorDist = dist;
            }
        }
        if (melhor != null) {
            usados.add(melhor.getId());
        }
        return melhor;
    }

    private static BigDecimal soma(List<ItemPrevia> itens, Tipo tipo) {
        return itens.stream().filter(i -> i.status() == Status.NOVO && i.tipo() == tipo && !i.oculta())
                .map(ItemPrevia::valor).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
