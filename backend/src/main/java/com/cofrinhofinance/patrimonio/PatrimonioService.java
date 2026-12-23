package com.cofrinhofinance.patrimonio;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.Optional;
import java.util.Set;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountRepository;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.owner.OwnerRepository;
import com.cofrinhofinance.patrimonio.BcbApi.Serie;
import com.cofrinhofinance.cambio.Cambio;
import com.cofrinhofinance.cambio.Cambio.Cotacoes;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.PorMoeda;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.ContaResumo;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Evolucao;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.ItemRendimento;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.PontoEvolucao;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.PontoIndice;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.PorTipo;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Rendimento;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Reserva;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.ReservaRequest;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Resumo;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Vencimento;

/**
 * Patrimônio de cada pessoa: contas (sem cartões, que são dívida) + investimentos,
 * cada moeda separada (com a soma em reais pela cotação do app), com a reserva de emergência, a evolução mês a mês e o
 * rendimento comparado com o CDI e o IPCA.
 */
@Service
public class PatrimonioService {

    /** Meses completos de gastos usados na média da reserva. */
    static final int MESES_DE_GASTO = 6;
    static final int MESES_EVOLUCAO = 12;
    /** Primeiro mês com lançamentos que começa depois deste dia não entra na média (está pela metade). */
    static final int DIA_LIMITE_PRIMEIRO_MES = 5;

    private final InvestimentoService investimentos;
    private final AccountRepository accounts;
    private final OwnerRepository owners;
    private final Indices indices;
    private final Cambio cambio;
    private final JdbcClient jdbc;
    private final Clock clock;

    PatrimonioService(InvestimentoService investimentos, AccountRepository accounts, OwnerRepository owners,
                      Indices indices, Cambio cambio, JdbcClient jdbc, Clock clock) {
        this.investimentos = investimentos;
        this.accounts = accounts;
        this.owners = owners;
        this.indices = indices;
        this.cambio = cambio;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    // ------------------------------------------------------------------ resumo

    @Transactional
    public Resumo resumo(Long ownerId) {
        LocalDate hoje = LocalDate.now(clock);
        YearMonth mes = YearMonth.from(hoje);
        Cotacoes cot = cambio.atuais();
        List<Investimento> inv = investimentos.doDono(ownerId);
        fotografar(ownerId, mes, inv);

        List<ContaResumo> contas = contas(ownerId, hoje);
        Map<Moeda, BigDecimal> contasPorMoeda = somaContas(contas);
        Map<Moeda, BigDecimal> investido = somaInvestido(inv);
        BigDecimal total = emReais(soma(contasPorMoeda, investido), cot.reaisPor());

        // variação no mês: contra o fim do mês passado (com a cotação daquele dia)
        BigDecimal variacao = null;
        Map<Moeda, BigDecimal> antesPorMoeda = null;
        YearMonth anterior = mes.minusMonths(1);
        Optional<Map<Moeda, BigDecimal>> fotoAnterior = foto(ownerId, anterior);
        if (fotoAnterior.isPresent() || inv.isEmpty()) {
            LocalDate fim = anterior.atEndOfMonth();
            antesPorMoeda = soma(contasEm(ownerId, fim), fotoAnterior.orElseGet(PatrimonioService::zerado));
            variacao = total.subtract(emReais(antesPorMoeda, cotacoesEm(fim, cot.reaisPor())));
        }

        List<PorMoeda> porMoeda = new ArrayList<>();
        Set<Moeda> tem = EnumSet.noneOf(Moeda.class);
        contas.forEach(c -> tem.add(c.moeda()));
        inv.forEach(i -> tem.add(i.getMoeda()));
        for (Moeda m : Moeda.values()) {
            if (!tem.contains(m)) {
                continue;
            }
            BigDecimal t = contasPorMoeda.get(m).add(investido.get(m));
            porMoeda.add(new PorMoeda(m, contasPorMoeda.get(m), investido.get(m), t, cot.emReais(t, m).orElse(null),
                    antesPorMoeda == null ? null : t.subtract(antesPorMoeda.get(m))));
        }

        return new Resumo(total, porMoeda, cot, variacao, contas, porTipo(inv, cot),
                reserva(ownerId, hoje, contas, inv, cot), vencimentos(inv, hoje));
    }

    /** Troca o que entra na reserva e a meta. */
    @Transactional
    public Resumo definirReserva(Long ownerId, ReservaRequest req) {
        List<Account> minhas = accounts.findByOwnerIdOrderByIdAsc(ownerId);
        for (Long id : req.contaIds()) {
            boolean ok = minhas.stream().anyMatch(a -> a.getId().equals(id) && !a.isCartao());
            if (!ok) {
                throw new NotFoundException("Conta " + id + " não encontrada.");
            }
        }
        minhas.forEach(a -> a.setReserva(req.contaIds().contains(a.getId())));
        investimentos.marcarReserva(ownerId, req.investimentoIds());
        owners.findById(ownerId).orElseThrow().setReservaMetaMeses(req.metaMeses());
        accounts.flush();
        return resumo(ownerId);
    }

    private Reserva reserva(Long ownerId, LocalDate hoje, List<ContaResumo> contas, List<Investimento> inv,
                            Cotacoes cot) {
        BigDecimal valor = BigDecimal.ZERO;
        int itens = 0;
        for (ContaResumo c : contas) {
            if (c.reserva()) {
                valor = valor.add(cot.emReais(c.saldo(), c.moeda()).orElse(BigDecimal.ZERO));
                itens++;
            }
        }
        for (Investimento i : inv) {
            if (i.isReserva()) {
                valor = valor.add(cot.emReais(i.getValor(), i.getMoeda()).orElse(BigDecimal.ZERO));
                itens++;
            }
        }
        int meta = owners.findById(ownerId).orElseThrow().getReservaMetaMeses();
        Gasto gasto = gastoMensal(ownerId, hoje, cot.reaisPor());
        Double meses = gasto.media() == null || gasto.media().signum() <= 0 ? null
                : Math.round(valor.doubleValue() / gasto.media().doubleValue() * 10) / 10.0;
        return new Reserva(valor, gasto.media(), gasto.meses(), meses, meta, itens);
    }

    record Gasto(BigDecimal media, int meses) {
    }

    /**
     * Média de gastos por mês (em reais) nos últimos meses completos, até 6. Fica de fora
     * o que não é gasto de verdade: transferências (inclusive pagar a fatura) e ocultos.
     */
    Gasto gastoMensal(Long ownerId, LocalDate hoje, Map<Moeda, BigDecimal> cot) {
        LocalDate primeiro = jdbc.sql("select min(data) from transactions where owner_id = ?").param(ownerId)
                .query(LocalDate.class).optional().orElse(null);
        if (primeiro == null) {
            return new Gasto(null, 0);
        }
        YearMonth atual = YearMonth.from(hoje);
        YearMonth inicioDados = YearMonth.from(primeiro).plusMonths(primeiro.getDayOfMonth() > DIA_LIMITE_PRIMEIRO_MES ? 1 : 0);
        YearMonth de = inicioDados.isAfter(atual.minusMonths(MESES_DE_GASTO)) ? inicioDados : atual.minusMonths(MESES_DE_GASTO);
        YearMonth ate = atual.minusMonths(1);
        if (de.isAfter(ate)) {
            return new Gasto(null, 0);
        }
        int meses = (int) ChronoUnit.MONTHS.between(de, ate) + 1;
        Map<Moeda, BigDecimal> soma = zerado();
        jdbc.sql("""
                select a.moeda, coalesce(sum(t.valor), 0) from transactions t join account a on a.id = t.account_id
                where t.owner_id = ? and t.tipo = 'DESPESA' and t.oculta = false and t.transfer_id is null
                  and t.data between ? and ?
                group by a.moeda
                """).param(ownerId).param(de.atDay(1)).param(ate.atEndOfMonth())
                .query((rs, n) -> soma.put(Moeda.valueOf(rs.getString(1)), rs.getBigDecimal(2))).list();
        BigDecimal total = emReais(soma, cot);
        return new Gasto(total.divide(BigDecimal.valueOf(meses), 2, RoundingMode.HALF_UP), meses);
    }

    private static List<PorTipo> porTipo(List<Investimento> inv, Cotacoes cot) {
        record Chave(TipoInvestimento tipo, Moeda moeda) {
        }
        Map<Chave, BigDecimal> soma = new LinkedHashMap<>();
        Map<Chave, Integer> qtd = new HashMap<>();
        for (Investimento i : inv) {
            Chave k = new Chave(i.getTipo(), i.getMoeda());
            soma.merge(k, i.getValor(), BigDecimal::add);
            qtd.merge(k, 1, Integer::sum);
        }
        return soma.entrySet().stream()
                .map(e -> new PorTipo(e.getKey().tipo(), e.getKey().tipo().rotulo(), e.getKey().moeda(), e.getValue(),
                        cot.emReais(e.getValue(), e.getKey().moeda()).orElse(null), qtd.get(e.getKey())))
                .sorted(Comparator.comparing((PorTipo p) -> p.emBrl() == null ? p.valor() : p.emBrl()).reversed())
                .toList();
    }

    private static List<Vencimento> vencimentos(List<Investimento> inv, LocalDate hoje) {
        return inv.stream().filter(i -> i.getVencimento() != null && !i.getVencimento().isBefore(hoje))
                .sorted(Comparator.comparing(Investimento::getVencimento).thenComparing(Investimento::getId))
                .map(i -> new Vencimento(i.getId(), i.getNome(), i.getVencimento(),
                        ChronoUnit.DAYS.between(hoje, i.getVencimento()), i.getMoeda(), i.getValor()))
                .toList();
    }

    // ---------------------------------------------------------------- evolução

    @Transactional
    public Evolucao evolucao(Long ownerId) {
        LocalDate hoje = LocalDate.now(clock);
        YearMonth atual = YearMonth.from(hoje);
        YearMonth inicio = atual.minusMonths(MESES_EVOLUCAO - 1);
        List<Investimento> inv = investimentos.doDono(ownerId);
        fotografar(ownerId, atual, inv);

        Map<YearMonth, Map<Moeda, BigDecimal>> fotos = new HashMap<>();
        jdbc.sql("select mes, investido_brl, investido_eur, investido_usd from patrimonio_mensal where owner_id = ? and mes >= ?")
                .param(ownerId).param(inicio.atDay(1))
                .query((rs, n) -> fotos.put(YearMonth.from(rs.getDate(1).toLocalDate()),
                        moedas(rs.getBigDecimal(2), rs.getBigDecimal(3), rs.getBigDecimal(4))))
                .list();
        YearMonth desde = jdbc.sql("select min(mes) from patrimonio_mensal where owner_id = ?").param(ownerId)
                .query(LocalDate.class).optional().map(YearMonth::from).orElse(null);
        Map<Moeda, BigDecimal> hojeCot = cambio.atuais().reaisPor();
        Map<Moeda, NavigableMap<LocalDate, BigDecimal>> historico = new EnumMap<>(Moeda.class);
        for (Moeda m : Moeda.values()) {
            historico.put(m, indices.desde(m, inicio.atDay(1)));
        }

        List<PontoEvolucao> pontos = new ArrayList<>();
        for (YearMonth m = inicio; !m.isAfter(atual); m = m.plusMonths(1)) {
            LocalDate data = m.equals(atual) ? hoje : m.atEndOfMonth();
            Map<Moeda, BigDecimal> c = contasEm(ownerId, data);
            Map<Moeda, BigDecimal> i = m.equals(atual) ? somaInvestido(inv) : fotos.get(m);
            Map<Moeda, BigDecimal> cot = m.equals(atual) ? hojeCot : cotacoesEm(historico, data, hojeCot);
            BigDecimal contasEmBrl = emReais(c, cot);
            BigDecimal investidoEmBrl = i == null ? null : emReais(i, cot);
            pontos.add(new PontoEvolucao(m, c, i, cot, contasEmBrl, investidoEmBrl,
                    contasEmBrl.add(orZero(investidoEmBrl))));
        }
        return new Evolucao(pontos, desde);
    }

    /**
     * Guarda (ou atualiza) quanto está investido no mês. Quem nunca teve investimento
     * não ganha foto: a série começa quando o primeiro aparece.
     */
    @Transactional
    public void fotografar(Long ownerId, YearMonth mes, List<Investimento> inv) {
        if (inv.isEmpty() && foto(ownerId, mes).isEmpty()
                && jdbc.sql("select count(*) from patrimonio_mensal where owner_id = ?").param(ownerId)
                        .query(Long.class).single() == 0) {
            return;
        }
        Map<Moeda, BigDecimal> soma = somaInvestido(inv);
        jdbc.sql("""
                insert into patrimonio_mensal (owner_id, mes, investido_brl, investido_eur, investido_usd, atualizado_em)
                values (?, ?, ?, ?, ?, now())
                on conflict (owner_id, mes) do update
                  set investido_brl = excluded.investido_brl, investido_eur = excluded.investido_eur,
                      investido_usd = excluded.investido_usd, atualizado_em = now()
                """).param(ownerId).param(mes.atDay(1)).param(soma.get(Moeda.BRL)).param(soma.get(Moeda.EUR))
                .param(soma.get(Moeda.USD))
                .update();
    }

    @Transactional
    public void fotografar(Long ownerId) {
        fotografar(ownerId, YearMonth.now(clock), investimentos.doDono(ownerId));
    }

    // -------------------------------------------------------------- rendimento

    @Transactional
    public Rendimento rendimento(Long ownerId) {
        LocalDate hoje = LocalDate.now(clock);
        YearMonth atual = YearMonth.from(hoje);
        YearMonth janela = atual.minusMonths(MESES_EVOLUCAO - 1);
        List<Investimento> inv = investimentos.doDono(ownerId);
        List<Investimento> comparaveis = inv.stream()
                .filter(i -> i.getMoeda() == Moeda.BRL && i.getValorAplicado() != null && i.getDataAplicacao() != null)
                .toList();
        int emOutraMoeda = (int) inv.stream().filter(i -> i.getMoeda() != Moeda.BRL).count();
        int semDados = (int) inv.stream().filter(i -> i.getMoeda() == Moeda.BRL).count() - comparaveis.size();

        YearMonth maisAntigo = comparaveis.stream().map(i -> YearMonth.from(i.getDataAplicacao()))
                .min(Comparator.naturalOrder()).filter(m -> m.isBefore(janela)).orElse(janela);
        NavigableMap<YearMonth, BigDecimal> cdi = indices.mensal(Serie.CDI, maisAntigo.minusMonths(1));
        NavigableMap<YearMonth, BigDecimal> ipca = indices.mensal(Serie.IPCA, maisAntigo.minusMonths(1));
        YearMonth ipcaAte = ipca.isEmpty() ? null : ipca.lastKey();

        List<ItemRendimento> itens = new ArrayList<>();
        BigDecimal aplicado = BigDecimal.ZERO;
        BigDecimal valor = BigDecimal.ZERO;
        double seFosseCdi = 0;
        double seFosseIpca = 0;
        for (Investimento i : comparaveis) {
            double fCdi = Rendimentos.fator(i.getDataAplicacao(), hoje, cdi, true);
            double fIpca = Rendimentos.fator(i.getDataAplicacao(), hoje, ipca, false);
            double rendeu = i.getValor().doubleValue() / i.getValorAplicado().doubleValue();
            itens.add(new ItemRendimento(i.getId(), i.getNome(), i.getTipo().rotulo(), i.getDataAplicacao(),
                    i.getValorAplicado(), i.getValor(), Rendimentos.percentual(rendeu), Rendimentos.percentual(fCdi),
                    Rendimentos.percentual(fIpca)));
            aplicado = aplicado.add(i.getValorAplicado());
            valor = valor.add(i.getValor());
            seFosseCdi += i.getValorAplicado().doubleValue() * fCdi;
            seFosseIpca += i.getValorAplicado().doubleValue() * fIpca;
        }
        itens.sort(Comparator.comparing(ItemRendimento::valor).reversed());

        List<PontoIndice> pontos = new ArrayList<>();
        LocalDate comeco = janela.atDay(1);
        for (YearMonth m = janela; !m.isAfter(atual); m = m.plusMonths(1)) {
            LocalDate fim = m.equals(atual) ? hoje : m.plusMonths(1).atDay(1);
            Double ipcaAcum = ipcaAte == null || m.isAfter(ipcaAte) ? null
                    : Rendimentos.percentual(Rendimentos.fator(comeco, fim, ipca, false));
            pontos.add(new PontoIndice(m, Rendimentos.percentual(Rendimentos.fator(comeco, fim, cdi, true)), ipcaAcum));
        }

        boolean tem = aplicado.signum() > 0;
        double base = aplicado.doubleValue();
        return new Rendimento(aplicado, valor,
                tem ? Rendimentos.percentual(valor.doubleValue() / base) : null,
                tem ? Rendimentos.percentual(seFosseCdi / base) : null,
                tem ? Rendimentos.percentual(seFosseIpca / base) : null,
                tem ? BigDecimal.valueOf(seFosseCdi).setScale(2, RoundingMode.HALF_UP) : null,
                ipcaAte, itens, semDados, emOutraMoeda, pontos);
    }

    // ----------------------------------------------------------------- apoio

    /** Contas que não são cartão, com o saldo até a data (lançamentos futuros não contam). */
    private List<ContaResumo> contas(Long ownerId, LocalDate ate) {
        return jdbc.sql("""
                select a.id, a.nome, a.moeda, a.reserva, a.saldo_inicial + coalesce((
                    select sum(case when t.tipo = 'RECEITA' then t.valor else -t.valor end)
                    from transactions t where t.account_id = a.id and t.data <= ?), 0)
                from account a where a.owner_id = ? and a.tipo <> 'CARTAO'
                order by a.id
                """).param(ate).param(ownerId)
                .query((rs, n) -> new ContaResumo(rs.getLong(1), rs.getString(2), Moeda.valueOf(rs.getString(3)),
                        rs.getBigDecimal(5), rs.getBoolean(4)))
                .list();
    }

    private Map<Moeda, BigDecimal> contasEm(Long ownerId, LocalDate ate) {
        return somaContas(contas(ownerId, ate));
    }

    private Optional<Map<Moeda, BigDecimal>> foto(Long ownerId, YearMonth mes) {
        return jdbc.sql("select investido_brl, investido_eur, investido_usd from patrimonio_mensal where owner_id = ? and mes = ?")
                .param(ownerId).param(mes.atDay(1))
                .query((rs, n) -> moedas(rs.getBigDecimal(1), rs.getBigDecimal(2), rs.getBigDecimal(3))).optional();
    }

    private static Map<Moeda, BigDecimal> somaContas(List<ContaResumo> contas) {
        Map<Moeda, BigDecimal> m = zerado();
        contas.forEach(c -> m.merge(c.moeda(), c.saldo(), BigDecimal::add));
        return m;
    }

    private static Map<Moeda, BigDecimal> somaInvestido(List<Investimento> inv) {
        Map<Moeda, BigDecimal> m = zerado();
        inv.forEach(i -> m.merge(i.getMoeda(), i.getValor(), BigDecimal::add));
        return m;
    }

    private static Map<Moeda, BigDecimal> moedas(BigDecimal brl, BigDecimal eur, BigDecimal usd) {
        Map<Moeda, BigDecimal> m = new EnumMap<>(Moeda.class);
        m.put(Moeda.BRL, brl);
        m.put(Moeda.EUR, eur);
        m.put(Moeda.USD, usd);
        return m;
    }

    private static Map<Moeda, BigDecimal> zerado() {
        BigDecimal z = BigDecimal.ZERO.setScale(2);
        return moedas(z, z, z);
    }

    private static Map<Moeda, BigDecimal> soma(Map<Moeda, BigDecimal> a, Map<Moeda, BigDecimal> b) {
        Map<Moeda, BigDecimal> m = new EnumMap<>(a);
        b.forEach((k, v) -> m.merge(k, v, BigDecimal::add));
        return m;
    }

    /** Soma tudo em reais; moeda sem cotação fica de fora (nunca entra crua na soma). */
    static BigDecimal emReais(Map<Moeda, BigDecimal> valores, Map<Moeda, BigDecimal> reaisPor) {
        BigDecimal t = BigDecimal.ZERO.setScale(2);
        for (Map.Entry<Moeda, BigDecimal> e : valores.entrySet()) {
            if (e.getKey() == Moeda.BRL) {
                t = t.add(e.getValue());
            } else if (reaisPor.get(e.getKey()) != null) {
                t = t.add(e.getValue().multiply(reaisPor.get(e.getKey())).setScale(2, RoundingMode.HALF_UP));
            }
        }
        return t;
    }

    /** A PTAX de cada moeda naquela data (a última antes dela); sem histórico, a de hoje. */
    private Map<Moeda, BigDecimal> cotacoesEm(LocalDate data, Map<Moeda, BigDecimal> hoje) {
        Map<Moeda, NavigableMap<LocalDate, BigDecimal>> historico = new EnumMap<>(Moeda.class);
        for (Moeda m : Moeda.values()) {
            historico.put(m, indices.desde(m, data));
        }
        return cotacoesEm(historico, data, hoje);
    }

    private static Map<Moeda, BigDecimal> cotacoesEm(Map<Moeda, NavigableMap<LocalDate, BigDecimal>> historico,
                                                     LocalDate data, Map<Moeda, BigDecimal> hoje) {
        Map<Moeda, BigDecimal> m = new EnumMap<>(Moeda.class);
        m.put(Moeda.BRL, BigDecimal.ONE);
        for (Moeda moeda : Moeda.values()) {
            if (moeda == Moeda.BRL) {
                continue;
            }
            Map.Entry<LocalDate, BigDecimal> e = historico.get(moeda).floorEntry(data);
            BigDecimal v = e != null ? e.getValue() : hoje.get(moeda);
            if (v != null) {
                m.put(moeda, v);
            }
        }
        return m;
    }

    private static BigDecimal orZero(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
