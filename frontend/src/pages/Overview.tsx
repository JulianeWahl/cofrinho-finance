import { useState } from 'react'

import {
  useCards,
  useCategoryComparison,
  useHeatmap,
  useInstallments,
  useInsights,
  useMe,
  useMonthly,
  useSpendingPace,
  useSubscriptions,
  useSummary,
} from '../api/hooks'
import type { Nivel } from '../api/types'
import { useConnectAccount } from '../app/connect/ConnectAccount'
import { useScope } from '../app/scope'
import { ChartCard } from '../components/fancy/ChartCard'
import { FlipCard } from '../components/fancy/FlipCard'
import { IconCard, IconInstallments, IconRepeat, IconWallet } from '../components/icons'
import { MonthlyChart } from '../components/MonthlyChart'
import { MonthNav } from '../components/MonthNav'
import { AccountsCard } from '../components/overview/AccountsCard'
import { CategoryBreakdown } from '../components/overview/CategoryBreakdown'
import { InsightHero } from '../components/overview/InsightHero'
import { PaceChart } from '../components/overview/PaceChart'
import { SpendingCalendar } from '../components/overview/SpendingCalendar'
import { Skeleton } from '../components/ui'
import { useMoney } from '../lib/fx'
import { currentMonth, monthRange, todayIso } from '../lib/month'
import { href, replaceQuery, useRouteQuery } from '../lib/router'
import { usePersistentState } from '../lib/usePersistentState'
import { CurrencyNote, NoAccounts, ScopeGate } from './common'

function saudacao(d = new Date()): string {
  const h = d.getHours()
  return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export function Overview() {
  const me = useMe(true)
  const nome = me.data?.nome.split(' ')[0]
  const query = useRouteQuery()
  const atual = currentMonth()
  const pedido = query.get('mes')
  const mes = pedido && /^\d{4}-\d{2}$/.test(pedido) && pedido <= atual ? pedido : atual

  return (
    <>
      <div className="relative">
        <div aria-hidden className="hero-glow pointer-events-none absolute -inset-x-10 -top-16 h-56 opacity-90" />
        <div className="relative flex flex-wrap items-end justify-between gap-3 pt-2 pb-1">
          <div>
            <h1 className="text-[34px] leading-[1.05] font-extrabold tracking-tight sm:text-[42px]">
              {saudacao()}
              {nome ? (
                <>
                  ,<br className="sm:hidden" /> {nome}
                </>
              ) : null}
            </h1>
            <p className="mt-2 text-sm text-muted">Veja como o seu dinheiro está se comportando.</p>
          </div>
          <MonthNav value={mes} onChange={(m) => replaceQuery({ mes: m === atual ? undefined : m })} />
        </div>
      </div>
      <ScopeGate empty={<NoAccounts />}>
        <OverviewContent mes={mes} />
      </ScopeGate>
    </>
  )
}

function OverviewContent({ mes }: { mes: string }) {
  const connect = useConnectAccount()
  const { params, ready, moeda, display, accounts, scope } = useScope()
  const [nivel, setNivel] = usePersistentState<Nivel>('cf.overview.nivel', 'CATEGORIA')
  const { from, to: fimDoMes } = monthRange(mes)
  // mês corrente: só até hoje (parcelas com data futura ainda não aconteceram)
  const [hoje] = useState(todayIso)
  const to = fimDoMes > hoje ? hoje : fimDoMes

  const insights = useInsights(params, mes, ready)
  const summary = useSummary(params, from, to, ready)
  const pace = useSpendingPace(params, mes, ready)
  const categorias = useCategoryComparison(params, mes, nivel, ready)
  const heatmap = useHeatmap(params, from, to, ready)
  const monthly = useMonthly(params, mes, ready)
  const money = useMoney(moeda, display)
  const cards = useCards()
  const installments = useInstallments()
  const subscriptions = useSubscriptions()
  const cartoes = (cards.data ?? []).filter((c) =>
    scope.kind === 'account' ? c.id === scope.id : c.moeda === moeda,
  )
  const parcelas = installments.data?.resumos.find((r) => r.moeda === moeda)
  const assinaturas = subscriptions.data?.resumos.find((r) => r.moeda === moeda)
  const limite = cartoes.reduce((t, c) => t + c.limite, 0)
  const disponivel = cartoes.reduce((t, c) => t + Math.max(0, c.disponivel), 0)

  const contas =
    scope.kind === 'account' ? accounts.filter((a) => a.id === scope.id) : accounts.filter((a) => a.moeda === moeda)

  return (
    <>
      <CurrencyNote money={money} source={moeda} />
      <InsightHero data={insights.data} isLoading={insights.isPending} error={insights.error} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Widget
          icon={IconWallet}
          label="Saldo"
          value={summary.data ? money.format(summary.data.saldo) : undefined}
          note={summary.data ? `${money.format(summary.data.saldoAnterior)} no início do mês` : undefined}
        />
        <Widget
          icon={IconRepeat}
          label="Fluxo do mês"
          tone={summary.data && summary.data.resultado < 0 ? 'negative' : 'positive'}
          value={summary.data ? `${summary.data.resultado > 0 ? '+' : ''}${money.format(summary.data.resultado)}` : undefined}
          note={
            summary.data
              ? `↑ ${money.formatCompact(summary.data.totalEntradas)}  ↓ ${money.formatCompact(summary.data.totalSaidas)}`
              : undefined
          }
        />
        <Widget
          icon={IconCard}
          label="Limite disponível"
          to={href('/panorama/cartoes')}
          value={cards.data ? (cartoes.length ? money.format(disponivel) : '—') : undefined}
          note={cartoes.length ? `de ${money.formatCompact(limite)}` : 'nenhum cartão'}
          bar={limite > 0 ? 1 - disponivel / limite : undefined}
        />
        <Widget
          icon={IconInstallments}
          label="Parcelas e assinaturas"
          to={href('/panorama/parcelas')}
          value={
            installments.data && subscriptions.data
              ? money.format((parcelas?.parcelasDoMes ?? 0) + (assinaturas?.gastoMensal ?? 0))
              : undefined
          }
          note={`${parcelas?.emAndamento ?? 0} parcelamento(s) · ${assinaturas?.ativas ?? 0} assinatura(s)`}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <ChartCard params={params} ready={ready} money={money} />
        </div>
        <div className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[15px] font-bold tracking-tight">Cartões</h2>
            <a href={href('/panorama/cartoes')} className="text-xs font-semibold text-brand">
              Ver todos →
            </a>
          </div>
          {cartoes.length === 0 ? (
            <p className="rounded-card border border-dashed border-line p-6 text-center text-sm text-muted">
              Nenhum cartão {scope.kind === 'account' ? 'nesta conta' : `em ${moeda}`}.{' '}
              <button
                type="button"
                onClick={() => connect.open()}
                className="hit-44 font-semibold text-brand-text underline-offset-2 hover:underline"
              >
                Adicionar
              </button>
            </p>
          ) : (
            <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:items-center lg:overflow-visible lg:px-0">
              {cartoes.map((c) => (
                <FlipCard key={c.id} card={c} money={money} className="shrink-0 snap-center" />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <PaceChart data={pace.data} money={money} isLoading={pace.isPending} error={pace.error} />
        </div>
        <div className="lg:col-span-2">
          <CategoryBreakdown
            data={categorias.data}
            money={money}
            nivel={nivel}
            onNivel={setNivel}
            isLoading={categorias.isPending}
            error={categorias.error}
          />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <SpendingCalendar mes={mes} data={heatmap.data} money={money} isLoading={heatmap.isPending} error={heatmap.error} />
        </div>
        <div className="lg:col-span-2">
          <AccountsCard accounts={contas} money={money} />
        </div>
      </div>

      <MonthlyChart data={monthly.data} money={money} isLoading={monthly.isPending} error={monthly.error} />
    </>
  )
}

function Widget({
  icon: Icon,
  label,
  value,
  note,
  tone,
  to,
  bar,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>
  label: string
  value: string | undefined
  note?: string
  tone?: 'positive' | 'negative'
  to?: string
  bar?: number
}) {
  const conteudo = (
    <>
      <span className="flex items-center gap-2 text-xs font-semibold text-muted">
        <span className="flex size-7 items-center justify-center rounded-full bg-surface-2 text-brand">
          <Icon className="size-4" />
        </span>
        {label}
      </span>
      {value === undefined ? (
        <Skeleton className="mt-3 h-7 w-28" />
      ) : (
        <span
          className={`mt-3 block truncate text-xl font-bold tracking-tight tabular-nums sm:text-2xl ${
            tone === 'negative' ? 'text-negative' : tone === 'positive' ? 'text-positive' : ''
          }`}
        >
          {value}
        </span>
      )}
      {bar !== undefined && (
        <span className="mt-2 block h-1 overflow-hidden rounded-full bg-surface-2">
          <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, Math.max(0, bar * 100))}%` }} />
        </span>
      )}
      {note && <span className="mt-1.5 block truncate text-[11px] text-muted">{note}</span>}
    </>
  )
  const cls = 'block rounded-card border border-line bg-surface/80 p-4 backdrop-blur sm:p-5'
  return to ? (
    <a href={to} className={`${cls} transition-colors hover:border-faint`}>
      {conteudo}
    </a>
  ) : (
    <div className={cls}>{conteudo}</div>
  )
}
