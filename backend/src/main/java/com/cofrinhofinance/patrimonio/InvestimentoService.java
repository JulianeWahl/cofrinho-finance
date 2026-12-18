package com.cofrinhofinance.patrimonio;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.patrimonio.InvestimentoDtos.InvestimentoRequest;
import com.cofrinhofinance.patrimonio.InvestimentoDtos.InvestimentoResponse;

/**
 * Investimentos de cada pessoa: os que ela cadastra à mão (cria, edita, apaga) e os
 * que chegam do banco pela Pluggy (só leitura; a sincronização atualiza e apaga).
 */
@Service
public class InvestimentoService {

    private final InvestimentoRepository repo;
    private final JdbcClient jdbc;
    private final Clock clock;

    InvestimentoService(InvestimentoRepository repo, JdbcClient jdbc, Clock clock) {
        this.repo = repo;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** O que a Pluggy devolveu de um investimento, já no formato do cofrinho. */
    public record DaPluggy(String id, String nome, String tipo, String subtipo, String moeda, BigDecimal saldo,
            BigDecimal aplicado, LocalDate dataAplicacao, LocalDate vencimento, String taxa, String status) {
    }

    @Transactional(readOnly = true)
    public List<InvestimentoResponse> listar(Long ownerId) {
        Map<Long, String> bancos = bancos(ownerId);
        return repo.doDono(ownerId).stream()
                .map(i -> InvestimentoResponse.of(i, i.getConnectionId() == null ? null : bancos.get(i.getConnectionId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Investimento> doDono(Long ownerId) {
        return repo.doDono(ownerId);
    }

    @Transactional(readOnly = true)
    public List<Investimento> vencendo(Long ownerId) {
        return repo.vencendo(ownerId, LocalDate.now(clock));
    }

    @Transactional
    public InvestimentoResponse criar(Long ownerId, InvestimentoRequest req) {
        Investimento i = Investimento.manual(ownerId, Instant.now(clock));
        aplicar(i, req);
        return InvestimentoResponse.of(repo.save(i), null);
    }

    @Transactional
    public InvestimentoResponse editar(Long ownerId, Long id, InvestimentoRequest req) {
        Investimento i = manual(ownerId, id);
        aplicar(i, req);
        return InvestimentoResponse.of(i, null);
    }

    @Transactional
    public void excluir(Long ownerId, Long id) {
        repo.delete(manual(ownerId, id));
    }

    /**
     * Troca o que vem de uma conexão pelo que a Pluggy devolveu agora: atualiza os que
     * já existiam (mantendo a marcação de reserva), cria os novos e apaga os que sumiram
     * ou foram resgatados por completo.
     *
     * @return quantos investimentos a conexão tem agora
     */
    @Transactional
    public int sincronizar(Long ownerId, Long connectionId, List<DaPluggy> doBanco) {
        Instant agora = Instant.now(clock);
        Map<String, Investimento> existentes = repo.findByConnectionId(connectionId).stream()
                .collect(Collectors.toMap(Investimento::getPluggyId, Function.identity()));
        Set<String> vistos = new HashSet<>();
        for (DaPluggy p : doBanco) {
            Moeda moeda = moeda(p.moeda());
            boolean resgatado = "TOTAL_WITHDRAWAL".equals(p.status());
            if (p.id() == null || moeda == null || p.saldo() == null || resgatado) {
                continue;
            }
            vistos.add(p.id());
            Investimento i = existentes.get(p.id());
            boolean novo = i == null;
            if (novo) {
                i = Investimento.daPluggy(ownerId, connectionId, p.id(), agora);
            }
            BigDecimal aplicado = p.aplicado() == null || p.aplicado().signum() <= 0 ? null : dinheiro(p.aplicado());
            String nome = StringUtils.hasText(p.nome()) ? corta(p.nome().strip(), 120) : "Investimento";
            i.atualizar(nome, TipoInvestimento.daPluggy(p.tipo(), p.subtipo()), moeda,
                    dinheiro(p.saldo().max(BigDecimal.ZERO)), aplicado,
                    aplicado == null ? null : p.dataAplicacao(), p.vencimento(),
                    p.taxa() == null ? null : corta(p.taxa(), 60), agora);
            if (novo) {
                repo.save(i);
            }
        }
        existentes.forEach((pluggyId, i) -> {
            if (!vistos.contains(pluggyId)) {
                repo.delete(i);
            }
        });
        return vistos.size();
    }

    /** Desconectar um banco apaga os investimentos que vieram dele. */
    @Transactional
    public void excluirDaConexao(Long connectionId) {
        repo.deleteAll(repo.findByConnectionId(connectionId));
        repo.flush();
    }

    /** Marca exatamente estes investimentos como reserva (os outros do dono deixam de ser). */
    @Transactional
    public void marcarReserva(Long ownerId, Set<Long> ids) {
        List<Investimento> todos = repo.doDono(ownerId);
        Set<Long> meus = todos.stream().map(Investimento::getId).collect(Collectors.toSet());
        for (Long id : ids) {
            if (!meus.contains(id)) {
                throw new NotFoundException("Investimento " + id + " não encontrado.");
            }
        }
        todos.forEach(i -> i.setReserva(ids.contains(i.getId())));
    }

    // ----------------------------------------------------------------- apoio

    private void aplicar(Investimento i, InvestimentoRequest req) {
        LocalDate hoje = LocalDate.now(clock);
        boolean temAplicado = req.valorAplicado() != null;
        boolean temData = req.dataAplicacao() != null;
        if (temAplicado != temData) {
            throw new BusinessException("Informe o valor aplicado e a data da aplicação juntos (ou nenhum dos dois).");
        }
        if (temData && req.dataAplicacao().isAfter(hoje)) {
            throw new BusinessException("A data da aplicação não pode ser no futuro.");
        }
        if (req.vencimento() != null && temData && !req.vencimento().isAfter(req.dataAplicacao())) {
            throw new BusinessException("O vencimento precisa ser depois da data da aplicação.");
        }
        String taxa = StringUtils.hasText(req.taxa()) ? req.taxa().strip() : null;
        i.atualizar(req.nome().strip(), req.tipo(), req.moeda(), dinheiro(req.valor()),
                temAplicado ? dinheiro(req.valorAplicado()) : null, req.dataAplicacao(), req.vencimento(), taxa,
                Instant.now(clock));
    }

    /** Busca um investimento manual do dono; os do banco não se editam pelo app. */
    private Investimento manual(Long ownerId, Long id) {
        Investimento i = repo.findByIdAndOwnerId(id, ownerId)
                .orElseThrow(() -> new NotFoundException("Investimento " + id + " não encontrado."));
        if (!i.isManual()) {
            throw new BusinessException("Este investimento vem do banco e é atualizado sozinho na sincronização.");
        }
        return i;
    }

    private Map<Long, String> bancos(Long ownerId) {
        Map<Long, String> m = new HashMap<>();
        jdbc.sql("select id, banco from bank_connection where owner_id = ?").param(ownerId)
                .query((rs, n) -> m.put(rs.getLong(1), rs.getString(2))).list();
        return m;
    }

    private static Moeda moeda(String codigo) {
        if (codigo == null) {
            return Moeda.BRL; // a Pluggy é brasileira: sem moeda, é real
        }
        try {
            return Moeda.valueOf(codigo.strip().toUpperCase(java.util.Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null; // moeda que o cofrinho não acompanha: fica de fora
        }
    }

    private static BigDecimal dinheiro(BigDecimal v) {
        return v.setScale(2, RoundingMode.HALF_UP);
    }

    private static String corta(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }
}
