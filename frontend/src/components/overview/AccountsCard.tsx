import type { ComponentType, SVGProps } from 'react'

import type { Account, DisplayCurrency, Moeda, TipoConta } from '../../api/types'
import { somaPorMoeda, useConversor } from '../../lib/fx'
import { href } from '../../lib/router'
import { IconBank, IconCard, IconPiggy, IconWallet } from '../icons'
import { MoedaBadge } from '../accounts/MoedaBadge'
import { Card, Money, MoneyList, Progress } from '../ui'

const ICONE: Record<TipoConta, ComponentType<SVGProps<SVGSVGElement>>> = {
  CORRENTE: IconBank,
  POUPANCA: IconPiggy,
  CARTEIRA: IconWallet,
  CARTAO: IconCard,
}
const TIPO: Record<TipoConta, string> = { CORRENTE: 'Conta corrente', POUPANCA: 'Poupança', CARTEIRA: 'Carteira', CARTAO: 'Cartão' }

/**
 * Contas do escopo com saldo; nos cartões, quanto do limite já foi usado. Cada conta
 * na sua moeda (ou convertida, com "Tudo em"); o saldo somado nunca mistura moedas.
 */
export function AccountsCard({ accounts, display }: { accounts: Account[]; display: DisplayCurrency | null }) {
  const conv = useConversor(display)
  const totais = somaPorMoeda(
    accounts.filter((a) => a.tipo !== 'CARTAO').map((a) => ({ valor: a.saldoAtual, moeda: a.moeda })),
    conv,
  )
  const m = (v: number, moeda: Moeda) => {
    const c = conv(v, moeda)
    return <Money value={c.value} currency={c.currency} original={c.original} />
  }
  return (
    <Card title="Suas contas" subtitle={<>Saldo somado: <MoneyList totais={totais} /></>} className="h-full">
      <ul className="divide-y divide-border">
        {accounts.map((a) => {
          const Icone = ICONE[a.tipo]
          const limite = a.tipo === 'CARTAO' && a.limite ? a.limite : null
          // limite comprometido (inclui parcelas futuras), como no app do banco
          const usado = limite ? Math.max(0, limite - (a.limiteDisponivel ?? limite)) : 0
          const pct = limite ? Math.min(100, (usado / limite) * 100) : 0
          return (
            <li key={a.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-fill text-text-muted" aria-hidden>
                  <Icone className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-body font-semibold">{a.nome}</span>
                    <MoedaBadge moeda={a.moeda} />
                  </p>
                  <p className="truncate text-caption font-normal text-text-muted">
                    {TIPO[a.tipo]}
                    {a.instituicao && a.instituicao !== a.nome ? ` · ${a.instituicao}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`text-body font-semibold ${a.saldoAtual < 0 && !limite ? 'text-negative' : ''}`}>
                    {limite ? m(usado, a.moeda) : m(a.saldoAtual, a.moeda)}
                  </p>
                  {limite && <p className="text-caption font-normal text-text-muted">usados de {m(limite, a.moeda)}</p>}
                </div>
              </div>
              {limite && (
                <a
                  href={href('/panorama/cartoes')}
                  className="hit-44 mt-2 ml-12 block rounded-badge"
                  aria-label={`Ver o cartão ${a.nome}: ${Math.round(pct)}% do limite usado`}
                >
                  <Progress
                    value={Math.max(pct, 1)}
                    label={`${a.nome}: limite usado`}
                    tone={pct >= 80 ? 'negative' : pct >= 50 ? 'warning' : 'positive'}
                  />
                  <span className="mt-1 block text-caption font-normal text-text-muted">
                    {Math.round(pct)}% do limite · disponível {m(Math.max(0, a.limiteDisponivel ?? 0), a.moeda)}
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
