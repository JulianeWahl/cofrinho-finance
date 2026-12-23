package com.cofrinhofinance.pote;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import com.cofrinhofinance.category.IconeCatalogo;
import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.ConflictException;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.MoneyFormat;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.patrimonio.PatrimonioDtos.Reserva;
import com.cofrinhofinance.patrimonio.PatrimonioService;
import com.cofrinhofinance.pote.PoteDtos.MetaAtingida;
import com.cofrinhofinance.pote.PoteDtos.MovimentoRequest;
import com.cofrinhofinance.pote.PoteDtos.MovimentoResponse;
import com.cofrinhofinance.pote.PoteDtos.Movimentado;
import com.cofrinhofinance.pote.PoteDtos.PoteRequest;
import com.cofrinhofinance.pote.PoteDtos.PoteResponse;

/**
 * Potes de cada pessoa. O dinheiro não sai das contas: o pote só marca quanto dele é
 * para cada objetivo. O pote Reserva acompanha a reserva de emergência do Patrimônio.
 */
@Service
public class PoteService {

    static final String RESERVA_SEM_MOVIMENTO = "O pote Reserva acompanha a reserva de emergência do Patrimônio: "
            + "para mudar o valor, mude o que conta como reserva lá.";

    private final PoteRepository potes;
    private final PoteMovimentoRepository movimentos;
    private final PatrimonioService patrimonio;
    private final ApplicationEventPublisher eventos;
    private final Clock clock;

    PoteService(PoteRepository potes, PoteMovimentoRepository movimentos, PatrimonioService patrimonio,
                ApplicationEventPublisher eventos, Clock clock) {
        this.potes = potes;
        this.movimentos = movimentos;
        this.patrimonio = patrimonio;
        this.eventos = eventos;
        this.clock = clock;
    }

    // ------------------------------------------------------------------ leitura

    /** Reserva primeiro; depois os outros, na ordem em que foram criados. */
    @Transactional
    public List<PoteResponse> listar(Long ownerId) {
        List<Pote> lista = new ArrayList<>(potes.findByOwnerIdOrderByIdAsc(ownerId));
        lista.sort(Comparator.comparing((Pote p) -> p.isReserva() ? 0 : 1));
        Map<Long, BigDecimal> guardado = movimentos.guardadoPorPoteMap(ownerId);
        Reserva reserva = lista.stream().anyMatch(Pote::isReserva) ? patrimonio.resumo(ownerId).reserva() : null;
        return lista.stream().map(p -> p.isReserva() ? dtoReserva(p, reserva)
                : dto(p, guardado.getOrDefault(p.getId(), BigDecimal.ZERO))).toList();
    }

    @Transactional
    public PoteResponse obter(Long ownerId, Long id) {
        return dto(exigir(ownerId, id));
    }

    @Transactional(readOnly = true)
    public List<MovimentoResponse> movimentos(Long ownerId, Long poteId) {
        Pote p = exigir(ownerId, poteId);
        return movimentos.findByPoteIdOrderByDataDescIdDesc(p.getId()).stream().map(MovimentoResponse::of).toList();
    }

    // ------------------------------------------------------------------ escrita

    @Transactional
    public PoteResponse criar(Long ownerId, PoteRequest req) {
        Pote.Tipo tipo = req.tipo() == null ? Pote.Tipo.COMUM : req.tipo();
        if (tipo == Pote.Tipo.RESERVA && potes.existsByOwnerIdAndTipo(ownerId, Pote.Tipo.RESERVA)) {
            throw new ConflictException("Você já tem um pote Reserva.");
        }
        String nome = req.nome().strip();
        if (potes.existsByOwnerIdAndNomeIgnoreCase(ownerId, nome)) {
            throw new ConflictException("Já existe um pote chamado \"" + nome + "\".");
        }
        Pote p = new Pote(ownerId, tipo, Instant.now(clock));
        aplicar(p, req);
        potes.save(p);
        PoteResponse r = dto(p);
        // um pote novo pode já nascer completo (a Reserva, por exemplo): sem aviso, só marca
        p.concluir(r.situacao() == PoteDtos.Situacao.COMPLETO, Instant.now(clock));
        return r;
    }

    @Transactional
    public PoteResponse editar(Long ownerId, Long id, PoteRequest req) {
        Pote p = exigir(ownerId, id);
        String nome = req.nome().strip();
        if (!p.getNome().equalsIgnoreCase(nome) && potes.existsByOwnerIdAndNomeIgnoreCase(ownerId, nome)) {
            throw new ConflictException("Já existe um pote chamado \"" + nome + "\".");
        }
        if (!p.isReserva() && req.moeda() != null && req.moeda() != p.getMoeda()
                && movimentos.guardado(p.getId()).signum() != 0) {
            throw new BusinessException("A moeda de um pote com dinheiro guardado não muda. Crie outro pote.");
        }
        aplicar(p, req);
        PoteResponse r = dto(p);
        p.concluir(r.situacao() == PoteDtos.Situacao.COMPLETO, Instant.now(clock));
        return r;
    }

    @Transactional
    public void excluir(Long ownerId, Long id) {
        potes.delete(exigir(ownerId, id));
    }

    /** Guarda (valor positivo) ou retira (negativo). Avisa quando acabou de chegar na meta. */
    @Transactional
    public Movimentado movimentar(Long ownerId, Long poteId, MovimentoRequest req, PoteMovimento.Origem origem) {
        Pote p = exigir(ownerId, poteId);
        if (p.isReserva()) {
            throw new BusinessException(RESERVA_SEM_MOVIMENTO);
        }
        BigDecimal valor = req.valor().setScale(2, RoundingMode.HALF_UP);
        if (valor.signum() == 0) {
            throw new BusinessException("O valor precisa ser diferente de zero.");
        }
        BigDecimal antes = movimentos.guardado(p.getId());
        if (valor.signum() < 0 && antes.add(valor).signum() < 0) {
            throw new BusinessException("Só tem " + MoneyFormat.format(antes, p.getMoeda()) + " no pote " + p.getNome() + ".");
        }
        LocalDate hoje = LocalDate.now(clock);
        LocalDate data = req.data() == null ? hoje : req.data();
        if (data.isAfter(hoje)) {
            throw new BusinessException("A data não pode ser no futuro.");
        }
        String desc = StringUtils.hasText(req.descricao()) ? req.descricao().strip() : null;
        PoteMovimento m = movimentos.save(new PoteMovimento(p, valor, origem, desc, data, Instant.now(clock)));
        PoteResponse r = dto(p, antes.add(valor));
        boolean chegou = p.concluir(r.situacao() == PoteDtos.Situacao.COMPLETO, Instant.now(clock));
        if (chegou) {
            eventos.publishEvent(new MetaAtingida(ownerId, p.getId(), p.getNome(), p.getMoeda(), p.getMeta(), origem));
        }
        return new Movimentado(dto(p, antes.add(valor)), MovimentoResponse.of(m), chegou);
    }

    /** Desfaz um movimento (o pote volta ao que era; sem aviso). */
    @Transactional
    public PoteResponse desfazer(Long ownerId, Long poteId, Long movimentoId) {
        Pote p = exigir(ownerId, poteId);
        PoteMovimento m = movimentos.findByIdAndPoteIdAndOwnerId(movimentoId, p.getId(), ownerId)
                .orElseThrow(() -> new NotFoundException("Movimento " + movimentoId + " não encontrado."));
        BigDecimal depois = movimentos.guardado(p.getId()).subtract(m.getValor());
        if (depois.signum() < 0) {
            throw new BusinessException("Desfazer este movimento deixaria o pote negativo.");
        }
        movimentos.delete(m);
        PoteResponse r = dto(p, depois);
        p.concluir(r.situacao() == PoteDtos.Situacao.COMPLETO, Instant.now(clock));
        return r;
    }

    /** O último movimento feito pelo bot (para o /desfazer). */
    @Transactional(readOnly = true)
    public Optional<PoteMovimento> ultimoDoBot(Long ownerId) {
        return movimentos.findFirstByOwnerIdAndOrigemOrderByIdDesc(ownerId, PoteMovimento.Origem.TELEGRAM);
    }

    @Transactional(readOnly = true)
    public Pote pote(Long ownerId, Long id) {
        return exigir(ownerId, id);
    }

    /**
     * Confere o pote Reserva (ele muda sem movimento: com o Patrimônio). Devolve o pote
     * quando ele acabou de chegar na meta, para o aviso diário.
     */
    @Transactional
    public Optional<PoteResponse> conferirReserva(Long ownerId) {
        Optional<Pote> reserva = potes.findByOwnerIdAndTipo(ownerId, Pote.Tipo.RESERVA);
        if (reserva.isEmpty()) {
            return Optional.empty();
        }
        Pote p = reserva.get();
        PoteResponse r = dto(p);
        boolean chegou = p.concluir(r.situacao() == PoteDtos.Situacao.COMPLETO, Instant.now(clock));
        return chegou ? Optional.of(dto(p)) : Optional.empty();
    }

    // ----------------------------------------------------------------- apoio

    private void aplicar(Pote p, PoteRequest req) {
        String icone = req.icone().strip();
        if (!IconeCatalogo.existe(icone)) {
            throw new BusinessException("Ícone \"" + icone + "\" não existe.");
        }
        String cor = StringUtils.hasText(req.cor()) ? req.cor().strip() : null;
        if (cor != null && !IconeCatalogo.CORES.contains(cor)) {
            throw new BusinessException("Cor \"" + cor + "\" não existe.");
        }
        if (p.isReserva()) {
            p.atualizar(req.nome().strip(), icone, cor, Moeda.BRL, null, req.prazo());
            return;
        }
        if (req.moeda() == null) {
            throw new BusinessException("Escolha a moeda do pote.");
        }
        if (req.meta() == null) {
            throw new BusinessException("Informe a meta do pote.");
        }
        p.atualizar(req.nome().strip(), icone, cor, req.moeda(), req.meta().setScale(2, RoundingMode.HALF_UP),
                req.prazo());
    }

    private Pote exigir(Long ownerId, Long id) {
        return potes.findByIdAndOwnerId(id, ownerId)
                .orElseThrow(() -> new NotFoundException("Pote " + id + " não encontrado."));
    }

    private PoteResponse dto(Pote p) {
        if (p.isReserva()) {
            return dtoReserva(p, patrimonio.resumo(p.getOwnerId()).reserva());
        }
        return dto(p, movimentos.guardado(p.getId()));
    }

    private PoteResponse dto(Pote p, BigDecimal guardado) {
        return montar(p, p.getMeta(), guardado);
    }

    /** Reserva: guardado = a reserva do Patrimônio; meta = meses da meta × gasto médio. */
    private PoteResponse dtoReserva(Pote p, Reserva r) {
        BigDecimal meta = r.gastoMensal() == null || r.gastoMensal().signum() <= 0 ? null
                : r.gastoMensal().multiply(BigDecimal.valueOf(r.metaMeses())).setScale(2, RoundingMode.HALF_UP);
        return montar(p, meta, r.valorBrl().setScale(2, RoundingMode.HALF_UP));
    }

    private PoteResponse montar(Pote p, BigDecimal meta, BigDecimal guardado) {
        Planos.Plano plano = Planos.calcular(meta, guardado, p.getPrazo(), YearMonth.now(clock));
        return new PoteResponse(p.getId(), p.getTipo(), p.getNome(), p.getIcone(), p.getCor(), p.getMoeda(), meta,
                guardado, plano.percentual(), plano.falta(), p.getPrazo(), plano.meses(), plano.porMes(),
                plano.situacao(), p.getConcluidoEm());
    }
}
