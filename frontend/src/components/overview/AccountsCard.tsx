import type { Account, TipoConta } from '../../api/types'
import type { Money } from '../../lib/fx'
import { href } from '../../lib/router'
import { Card } from '../ui'

const ICONE: Record<TipoConta, string> = { CORRENTE: '🏦', POUPANCA: '🐷', CARTEIRA: '👛', CARTAO: '💳' }
const TIPO: Record<TipoConta, string> = { CORRENTE: 'Conta corrente', POUPANCA: 'Poupança', CARTEIRA: 'Carteira', CARTAO: 'Cartão' }

/** Contas do escopo com saldo; nos cartões, quanto do limite já foi usado. */
export function AccountsCard({ accounts, money }: { accounts: Account[]; money: Money }) {
  const total = accounts.reduce((s, a) => s + a.saldoAtual, 0)
  return (
    <Card title="Suas contas" subtitle={`Saldo somado: ${money.format(total)}`} className="h-full">
      <ul className="divide-y divide-line">
        {accounts.map((a) => {
          const cartao = a.tipo === 'CARTAO' && a.limite
          // limite comprometido (inclui parcelas futuras), como no app do banco
          const usado = cartao ? Math.max(0, a.limite! - (a.limiteDisponivel ?? a.limite!)) : 0
          const pct = cartao ? Math.min(100, (usado / a.limite!) * 100) : 0
          return (
            <li key={a.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-lg" aria-hidden>
                  {ICONE[a.tipo]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{a.nome}</p>
                  <p className="truncate text-[11px] text-muted">
                    {TIPO[a.tipo]}
                    {a.instituicao && a.instituicao !== a.nome ? ` · ${a.instituicao}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-bold tabular-nums ${a.saldoAtual < 0 && !cartao ? 'text-negative' : ''}`}>
                    {cartao ? money.format(usado) : money.format(a.saldoAtual)}
                  </p>
                  {cartao && <p className="text-[11px] text-muted">usados de {money.format(a.limite!)}</p>}
                </div>
              </div>
              {cartao && (
                <a href={href('/panorama/cartoes')} className="mt-2 ml-12 block" title="Ver o cartão">
                  <span className="block h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <span
                      className={`block h-full rounded-full ${pct >= 80 ? 'bg-negative' : pct >= 50 ? 'bg-warning' : 'bg-positive'}`}
                      style={{ width: `${Math.max(pct, 1)}%` }}
                    />
                  </span>
                  <span className="mt-1 block text-[11px] text-muted">
                    {Math.round(pct)}% do limite · disponível {money.format(Math.max(0, a.limiteDisponivel ?? 0))}
                  </span>
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
