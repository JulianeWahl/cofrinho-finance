import type { Account, DisplayCurrency, Moeda, TipoConta } from '../../api/types'
import { useScope } from '../../app/scope'
import { somaPorMoeda, useConversor } from '../../lib/fx'
import { href } from '../../lib/router'
import { CategoryTile } from '../CategoryTile'
import { ButtonLink, Card, Money, MoneyList, Progress } from '../ui'

const TIPO: Record<TipoConta, string> = { CORRENTE: 'Conta corrente', POUPANCA: 'Poupança', CARTEIRA: 'Carteira', CARTAO: 'Cartão' }
const GRUPO_NOME: Record<Moeda, string> = { BRL: 'Reais', EUR: 'Euros', USD: 'Dólares' }

/** Ilustração 3D de cada tipo de conta (as mesmas das categorias). */
function Figura({ tipo }: { tipo: TipoConta }) {
  if (tipo === 'CARTAO') return <CategoryTile especial="pagamento-fatura" size="lg" />
  const icone = tipo === 'POUPANCA' ? 'grafico' : tipo === 'CARTEIRA' ? 'dinheiro' : 'banco'
  return <CategoryTile icone={icone} size="lg" />
}

/**
 * Todas as contas da pessoa, sempre, agrupadas por moeda com o total de cada grupo (como o
 * menu "Suas contas" do topo). A conta escolhida no filtro fica em destaque. Cada conta na sua
 * moeda; nos cartões, quanto do limite já foi usado. O saldo somado nunca mistura moedas.
 */
export function AccountsCard({ display }: { display: DisplayCurrency | null }) {
  const { accounts, moedas, contaId } = useScope()
  const conv = useConversor(display)
  const totais = somaPorMoeda(
    accounts.filter((a) => a.tipo !== 'CARTAO').map((a) => ({ valor: a.saldoAtual, moeda: a.moeda })),
    conv,
  )
  const nContas = accounts.filter((a) => a.tipo !== 'CARTAO').length
  const nCartoes = accounts.length - nContas
  const resumo = [
    nContas ? `${nContas} ${nContas === 1 ? 'conta' : 'contas'}` : '',
    nCartoes ? `${nCartoes} ${nCartoes === 1 ? 'cartão' : 'cartões'}` : '',
  ]
    .filter(Boolean)
    .join(' e ')

  return (
    <Card
      title="Suas contas"
      subtitle={
        accounts.length > 0 ? (
          <>
            Saldo somado: <MoneyList totais={totais} />
          </>
        ) : undefined
      }
      className="flex h-full flex-col"
    >
      {accounts.length === 0 ? (
        <p className="mb-5 text-body text-text-muted">Nenhuma conta ainda. Conecte um banco ou crie uma conta manual.</p>
      ) : (
        <div className="mb-5 space-y-5">
          {moedas.map((m) => (
            <Grupo key={m} moeda={m} contas={accounts.filter((a) => a.moeda === m)} ativa={contaId} />
          ))}
        </div>
      )}
      <footer className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
        <span className="text-caption text-text-muted">{resumo}</span>
        <ButtonLink size="sm" href={href('/config', { secao: 'contas' })}>
          Gerenciar contas
        </ButtonLink>
      </footer>
    </Card>
  )
}

function Grupo({ moeda, contas, ativa }: { moeda: Moeda; contas: Account[]; ativa: number | null }) {
  const total = contas.filter((a) => a.tipo !== 'CARTAO').reduce((s, a) => s + a.saldoAtual, 0)
  const tituloId = `card-contas-${moeda}`
  return (
    <section aria-labelledby={tituloId}>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 id={tituloId} className="text-caption font-semibold tracking-wide text-text-muted uppercase">
          {GRUPO_NOME[moeda]}
        </h3>
        <Money value={total} currency={moeda} className={`text-caption font-semibold ${total < 0 ? 'text-negative' : 'text-text-muted'}`} />
      </div>
      <ul className="space-y-1">
        {contas.map((a) => (
          <Linha key={a.id} a={a} ativa={ativa === a.id} />
        ))}
      </ul>
    </section>
  )
}

function Linha({ a, ativa }: { a: Account; ativa: boolean }) {
  const limite = a.tipo === 'CARTAO' && a.limite ? a.limite : null
  // limite comprometido (inclui parcelas futuras), como no app do banco
  const usado = limite ? Math.max(0, limite - (a.limiteDisponivel ?? limite)) : 0
  const pct = limite ? Math.min(100, (usado / limite) * 100) : 0
  return (
    <li
      aria-current={ativa ? 'true' : undefined}
      className={`rounded-control border px-2 py-2 ${ativa ? 'border-brand-text/40 bg-fill' : 'border-transparent'}`}
    >
      <div className="flex items-center gap-3">
        <Figura tipo={a.tipo} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-semibold">{a.nome}</p>
          <p className="flex min-w-0 items-center gap-1.5 text-caption font-normal text-text-muted">
            {ativa && <span className="shrink-0 rounded-badge bg-brand-text/10 px-1.5 font-semibold text-brand-text">no filtro</span>}
            <span className="truncate">
              {TIPO[a.tipo]}
              {a.instituicao && a.instituicao !== a.nome ? ` · ${a.instituicao}` : ''}
            </span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-body font-semibold">
            {limite ? (
              <Money value={usado} currency={a.moeda} />
            ) : (
              <Money value={a.saldoAtual} currency={a.moeda} className={a.saldoAtual < 0 ? 'text-negative' : ''} />
            )}
          </p>
          {limite && (
            <p className="text-caption font-normal text-text-muted">
              usados de <Money value={limite} currency={a.moeda} />
            </p>
          )}
        </div>
      </div>
      {limite && (
        <a
          href={href('/panorama/cartoes')}
          className="hit-44 mt-2 ml-15 block rounded-badge"
          aria-label={`Ver o cartão ${a.nome}: ${Math.round(pct)}% do limite usado`}
        >
          <Progress
            value={Math.max(pct, 1)}
            label={`${a.nome}: limite usado`}
            tone={pct >= 80 ? 'negative' : pct >= 50 ? 'warning' : 'positive'}
          />
          <span className="mt-1 block text-caption font-normal text-text-muted">
            {Math.round(pct)}% do limite · disponível <Money value={Math.max(0, a.limiteDisponivel ?? 0)} currency={a.moeda} />
          </span>
        </a>
      )}
    </li>
  )
}
