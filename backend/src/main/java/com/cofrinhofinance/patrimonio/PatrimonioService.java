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
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cofrinhofinance.account.Account;
import com.cofrinhofinance.account.AccountRepository;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.owner.OwnerRepository;
import com.cofrinhofinance.patrimonio.BcbApi.Serie;
import com.cofrinhofinance.patrimonio.Indices.Cotacao;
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
 * em reais e em euros, com a reserva de emergência, a evolução mês a mês e o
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
    private final JdbcClient jdbc;
    private final Clock clock;

    PatrimonioService(InvestimentoService investimentos, AccountRepository accounts, OwnerRepository owners,
                      Indices indices, JdbcClient jdbc, Clock clock) {
        this.investimentos = investimentos;
        this.accounts = accounts;
        this.owners = owners;
        this.indices = indices;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    // ------------------------------------------------------------------ resumo

    @Transactional
    public Resumo resumo(Long ownerId) {
        LocalDate hoje = LocalDate.now(clock);
        YearMonth mes = YearMonth.from(hoje);
        Cotacao cotacao = indices.euro(hoje).orElse(null);
        BigDecimal cot = cotacao == null ? null : cotacao.valor();
        List<Investimento> inv = investimentos.doDono(ownerId);
        fotografar(ownerId, mes, inv);

        List<ContaResumo> contas = contas(ownerId, hoje);
        Map<Moeda, BigDecimal> contasPorMoeda = somaContas(contas);
        Map<Moeda, BigDecimal> investido = somaInvestido(inv);
        BigDecimal brl = contasPorMoeda.get(Moeda.BRL).add(investido.get(Moeda.BRL));
        BigDecimal eur = contasPorMoeda.get(Moeda.EUR).add(investido.get(Moeda.EUR));
        BigDecimal eurEmBrl = emBrl(eur, Moeda.EUR, cot);
        BigDecimal total = brl.add(eurEmBrl == null ? BigDecimal.ZERO : eurEmBrl);

        // variação no mês: contra o fim do mês passado (com a cotação daquele dia)
        BigDecimal variacao = null;
        YearMonth anterior = mes.minusMonths(1);
        Optional<Map<Moeda, BigDecimal>> fotoAnterior = foto(ownerId, anterior);
        if (fotoAnterior.isPresent() || inv.isEmpty()) {
            LocalDate fim = anterior.atEndOfMonth();
            Map<Moeda, BigDecimal> c = contasEm(ownerId, fim);
            Map<Moeda, BigDecimal> i = fotoAnterior.orElseGet(PatrimonioService::zerado);
            var naquele = indices.euroDesde(fim).floorEntry(fim);
            BigDecimal cotFim = naquele == null ? cot : naquele.getValue();
            BigDecimal antes = c.get(Moeda.BRL).add(i.get(Moeda.BRL))
                    .add(orZero(emBrl(c.get(Moeda.EUR).add(i.get(Moeda.EUR)), Moeda.EUR, cotFim)));
            variacao = total.subtract(antes);
        }

        return new Resumo(total, brl, eur, eurEmBrl, cotacao, contasPorMoeda.get(Moeda.BRL),
                contasPorMoeda.get(Moeda.EUR), investido.get(Moeda.BRL), investido.get(Moeda.EUR), variacao, contas,
                porTipo(inv, cot), reserva(ownerId, hoje, contas, inv, cot), vencimentos(inv, hoje));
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
                            BigDecimal cot) {
        BigDecimal valor = BigDecimal.ZERO;
        int itens = 0;
        for (ContaResumo c : contas) {
            if (c.reserva()) {
                valor = valor.add(orZero(emBrl(c.saldo(), c.moeda(), cot)));
                itens++;
            }
        }
        for (Investimento i : inv) {
            if (i.isReserva()) {
                valor = valor.add(orZero(emBrl(i.getValor(), i.getMoeda(), cot)));
                itens++;
            }
        }
        int meta = owners.findById(ownerId).orElseThrow().getReservaMetaMeses();
        Gasto gasto = gastoMensal(ownerId, hoje, cot);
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
    Gasto gastoMensal(Long ownerId, LocalDate hoje, BigDecimal cot) {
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
        BigDecimal total = soma.get(Moeda.BRL).add(orZero(emBrl(soma.get(Moeda.EUR), Moeda.EUR, cot)));
        return new Gasto(total.divide(BigDecimal.valueOf(meses), 2, RoundingMode.HALF_UP), meses);
    }

    private static List<PorTipo> porTipo(List<Investimento> inv, BigDecimal cot) {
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
                        emBrl(e.getValue(), e.getKey().moeda(), cot), qtd.get(e.getKey())))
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
        jdbc.sql("select mes, investido_brl, investido_eur from patrimonio_mensal where owner_id = ? and mes >= ?")
                .param(ownerId).param(inicio.atDay(1))
                .query((rs, n) -> fotos.put(YearMonth.from(rs.getDate(1).toLocalDate()),
                        moedas(rs.getBigDecimal(2), rs.getBigDecimal(3))))
                .list();
        YearMonth desde = jdbc.sql("select min(mes) from patrimonio_mensal where owner_id = ?").param(ownerId)
                .query(LocalDate.class).optional().map(YearMonth::from).orElse(null);
        NavigableMap<LocalDate, BigDecimal> euro = indices.euroDesde(inicio.atDay(1));
        BigDecimal cotHoje = euro.isEmpty() ? null : euro.lastEntry().getValue();

        List<PontoEvolucao> pontos = new ArrayList<>();
        for (YearMonth m = inicio; !m.isAfter(atual); m = m.plusMonths(1)) {
            LocalDate data = m.equals(atual) ? hoje : m.atEndOfMonth();
            Map<Moeda, BigDecimal> c = contasEm(ownerId, data);
            Map<Moeda, BigDecimal> i = m.equals(atual) ? somaInvestido(inv) : fotos.get(m);
            BigDecimal cot = euro.floorEntry(data) == null ? cotHoje : euro.floorEntry(data).getValue();
            BigDecimal contasEmBrl = c.get(Moeda.BRL).add(orZero(emBrl(c.get(Moeda.EUR), Moeda.EUR, cot)));
            BigDecimal investidoEmBrl = i == null ? null
                    : i.get(Moeda.BRL).add(orZero(emBrl(i.get(Moeda.EUR), Moeda.EUR, cot)));
            pontos.add(new PontoEvolucao(m, c.get(Moeda.BRL), c.get(Moeda.EUR),
                    i == null ? null : i.get(Moeda.BRL), i == null ? null : i.get(Moeda.EUR), cot, contasEmBrl,
                    investidoEmBrl, contasEmBrl.add(orZero(investidoEmBrl))));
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
                insert into patrimonio_mensal (owner_id, mes, investido_brl, investido_eur, atualizado_em)
                values (?, ?, ?, ?, now())
                on conflict (owner_id, mes) do update
                  set investido_brl = excluded.investido_brl, investido_eur = excluded.investido_eur,
                      atualizado_em = now()
                """).param(ownerId).param(mes.atDay(1)).param(soma.get(Moeda.BRL)).param(soma.get(Moeda.EUR))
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
        int emEuro = (int) inv.stream().filter(i -> i.getMoeda() == Moeda.EUR).count();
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
                ipcaAte, itens, semDados, emEuro, pontos);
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
        return jdbc.sql("select investido_brl, investido_eur from patrimonio_mensal where owner_id = ? and mes = ?")
                .param(ownerId).param(mes.atDay(1))
                .query((rs, n) -> moedas(rs.getBigDecimal(1), rs.getBigDecimal(2))).optional();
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

    private static Map<Moeda, BigDecimal> moedas(BigDecimal brl, BigDecimal eur) {
        Map<Moeda, BigDecimal> m = new EnumMap<>(Moeda.class);
        m.put(Moeda.BRL, brl);
        m.put(Moeda.EUR, eur);
        return m;
    }

    private static Map<Moeda, BigDecimal> zerado() {
        return moedas(BigDecimal.ZERO.setScale(2), BigDecimal.ZERO.setScale(2));
    }

    /** Valor em reais; euro sem cotação: null. */
    static BigDecimal emBrl(BigDecimal valor, Moeda moeda, BigDecimal cotacao) {
        if (moeda == Moeda.BRL) {
            return valor;
        }
        return cotacao == null ? null : valor.multiply(cotacao).setScale(2, RoundingMode.HALF_UP);
    }

    private static BigDecimal orZero(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
