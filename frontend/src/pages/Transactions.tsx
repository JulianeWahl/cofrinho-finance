import { useEffect, useMemo, useState } from 'react'

import { useCategoryTree, useSetOculta, useTransactionsInfinite, useTransactionTotals } from '../api/hooks'
import type { TransactionFilters } from '../api/hooks'
import type { DisplayCurrency, Tipo, Transaction } from '../api/types'
import { useScope } from '../app/scope'
import { MonthNav } from '../components/MonthNav'
import { CategorySelect } from '../components/transactions/CategorySelect'
import { TransactionRow } from '../components/transactions/TransactionRow'
import { Badge, Button, buttonStyles, Card, ErrorMessage, inputClass, PageHeader, Segmented, Skeleton, Spinner } from '../components/ui'
import { useMoney, useRates } from '../lib/fx'
import { convert, formatMoney } from '../lib/money'
import { currentMonth, monthLabel, monthRange, relativeDayLabel, todayIso } from '../lib/month'
import { href, replaceQuery, useRouteQuery } from '../lib/router'
import { CurrencyNote, NoAccounts, ScopeGate } from './common'

type TipoFiltro = 'TODOS' | Tipo

/** Estado dos filtros mora na URL (#/transacoes?q=&cat=&tipo=&mes=&todo=1&ocultas=1). */
function useFilters() {
  const q = useRouteQuery()
  const atual = currentMonth()
  const mes = q.get('mes') && /^\d{4}-\d{2}$/.test(q.get('mes')!) ? q.get('mes')! : atual
  const tipo = (q.get('tipo') as TipoFiltro | null) ?? 'TODOS'
  const raw = {
    q: q.get('q') ?? '',
    cat: q.get('cat') ? Number(q.get('cat')) : undefined,
    tipo: tipo === 'DESPESA' || tipo === 'RECEITA' ? tipo : ('TODOS' as TipoFiltro),
    mes,
    todo: q.get('todo') === '1',
    ocultas: q.get('ocultas') === '1',
  }
  const set = (patch: Partial<typeof raw>) => {
    const n = { ...raw, ...patch }
    replaceQuery({
      q: n.q || undefined,
      cat: n.cat,
      tipo: n.tipo === 'TODOS' ? undefined : n.tipo,
      mes: n.mes === atual ? undefined : n.mes,
      todo: n.todo ? '1' : undefined,
      ocultas: n.ocultas ? '1' : undefined,
    })
  }
  return [raw, set] as const
}

export function TransactionsPage() {
  return (
    <>
      <PageHeader
        title="Transações"
        subtitle="Tudo o que entrou e saiu, dia a dia."
        actions={
          <a href={href('/config', { secao: 'importar' })} className={buttonStyles('secondary')}>
            Importar extrato
          </a>
        }
      />
      <ScopeGate empty={<NoAccounts />}>
        <TransactionsContent />
      </ScopeGate>
    </>
  )
}

function TransactionsContent() {
  const { params, ready, moeda, display } = useScope()
  const [f, setF] = useFilters()
  const tree = useCategoryTree()
  const money = useMoney(moeda, display)
  const { data: rates } = useRates()
  const setOculta = useSetOculta()
  const [hoje] = useState(todayIso)

  // busca com atraso: não consulta a cada tecla
  const [texto, setTexto] = useState(f.q)
  const [qAnterior, setQAnterior] = useState(f.q)
  if (f.q !== qAnterior) {
    // a busca mudou por fora (limpar filtros, voltar no histórico): acompanha
    setQAnterior(f.q)
    setTexto(f.q)
  }
  useEffect(() => {
    if (texto === f.q) return
    const id = window.setTimeout(() => setF({ q: texto.trim() }), 350)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto])

  const periodo = f.todo ? {} : monthRange(f.mes)
  const filters: TransactionFilters = {
    ...params,
    ...periodo,
    q: f.q || undefined,
    categoryId: f.cat,
    tipo: f.tipo === 'TODOS' ? undefined : f.tipo,
    ocultas: f.ocultas,
  }
  const list = useTransactionsInfinite(filters, ready)
  const totals = useTransactionTotals(filters, ready)

  const items = useMemo(() => list.data?.pages.flatMap((p) => p.content) ?? [], [list.data])
  const total = list.data?.pages[0]?.totalElements ?? 0
  const porDia = useMemo(() => groupByDay(items), [items])
  const tot = totals.data?.porMoeda.find((t) => t.moeda === moeda) ?? totals.data?.porMoeda[0]

  function format(valor: number, origem: Transaction['moeda']) {
    const v = convert(valor, origem, money.currency as DisplayCurrency, rates)
    return v === null ? formatMoney(valor, origem) : formatMoney(v, money.currency)
  }

  const filtrando = !!(f.q || f.cat || f.tipo !== 'TODOS' || f.ocultas || f.todo)

  return (
    <>
      <CurrencyNote money={money} source={moeda} />

      {/* filtros */}
      <div className="space-y-3 rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-60 flex-1">
            <span className="sr-only">Buscar</span>
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4.5 4.5" />
            </svg>
            <input
              type="search"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Buscar (ex.: mercado, uber)"
              className={`${inputClass} h-10 w-full pl-9`}
            />
          </label>
          <Segmented
            label="Período"
            value={f.todo ? 'tudo' : 'mes'}
            onChange={(v) => setF({ todo: v === 'tudo' })}
            options={[
              { value: 'mes', label: 'Por mês' },
              { value: 'tudo', label: 'Tudo' },
            ]}
          />
          {!f.todo && <MonthNav value={f.mes} onChange={(m) => setF({ mes: m })} />}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <Segmented
            label="Tipo"
            value={f.tipo}
            onChange={(v) => setF({ tipo: v, cat: undefined })}
            options={[
              { value: 'TODOS', label: 'Tudo' },
              { value: 'DESPESA', label: 'Saídas' },
              { value: 'RECEITA', label: 'Entradas' },
            ]}
          />
          <CategorySelect
            tree={tree.data ?? []}
            tipo={f.tipo === 'TODOS' ? undefined : f.tipo}
            value={f.cat}
            onChange={(cat) => setF({ cat })}
          />
          <label className="flex h-9 items-center gap-2 text-sm font-medium text-muted">
            <input
              type="checkbox"
              checked={f.ocultas}
              onChange={(e) => setF({ ocultas: e.target.checked })}
              className="size-4 accent-[var(--brand)]"
            />
            Mostrar ocultas
          </label>
          {filtrando && (
            <Button variant="ghost" onClick={() => replaceQuery({ mes: f.mes === currentMonth() ? undefined : f.mes })}>
              Limpar filtros
            </Button>
          )}
        </div>
      </div>

      {/* totais */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Stat label="Lançamentos" value={tot ? String(tot.quantidade) : totals.isPending ? null : '0'} />
        <Stat label="Entrou" value={tot ? money.format(tot.receitas) : totals.isPending ? null : money.format(0)} tone="text-positive" />
        <Stat label="Saiu" value={tot ? money.format(tot.despesas) : totals.isPending ? null : money.format(0)} />
      </div>

      {/* lista */}
      <Card
        title={f.todo ? 'Todo o período' : <span className="first-letter:uppercase">{monthLabel(f.mes)}</span>}
        subtitle={list.data ? `${total} lançamento(s)${f.q ? ` com "${f.q}"` : ''}` : undefined}
        className="p-0! sm:p-0! [&>header]:px-5 [&>header]:pt-5"
      >
        {list.error ? (
          <div className="p-5">
            <ErrorMessage error={list.error} />
          </div>
        ) : list.isPending ? (
          <Spinner />
        ) : items.length === 0 ? (
          <div className="px-5 pb-10 pt-4 text-center">
            <p className="text-3xl" aria-hidden>
              🔍
            </p>
            <p className="mt-2 font-semibold">Nada por aqui</p>
            <p className="mt-1 text-sm text-muted">
              {filtrando ? 'Nenhuma transação com esses filtros.' : 'Nenhuma transação neste mês ainda.'}
            </p>
          </div>
        ) : (
          <div className={list.isPlaceholderData ? 'opacity-60 transition-opacity' : ''}>
            {porDia.map(([dia, ts]) => {
              const gasto = ts
                .filter((t) => t.tipo === 'DESPESA' && !t.transferId && !t.oculta)
                .reduce((s, t) => s + (convert(t.valor, t.moeda, money.currency as DisplayCurrency, rates) ?? t.valor), 0)
              return (
                <section key={dia} aria-label={relativeDayLabel(dia)}>
                  <header className="flex items-center justify-between border-y border-line bg-surface-2/60 px-4 py-1.5 text-xs font-semibold text-muted sm:px-5">
                    <span className="flex items-center gap-2">
                      {relativeDayLabel(dia)}
                      {dia > hoje && <Badge tone="info">previsto</Badge>}
                    </span>
                    {gasto > 0 && (
                      <span className="tabular-nums">
                        {dia > hoje ? 'vai sair' : 'gastou'} {formatMoney(gasto, money.currency)}
                      </span>
                    )}
                  </header>
                  <ul className="divide-y divide-line">
                    {ts.map((t) => (
                      <TransactionRow
                        key={t.id}
                        t={t}
                        format={format}
                        busy={setOculta.isPending && setOculta.variables?.id === t.id}
                        onToggleOculta={(x) => setOculta.mutate({ id: x.id, oculta: !x.oculta })}
                      />
                    ))}
                  </ul>
                </section>
              )
            })}
            {list.hasNextPage && (
              <div className="border-t border-line p-4 text-center">
                <Button onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>
                  {list.isFetchingNextPage ? 'Carregando…' : `Carregar mais (${total - items.length} restantes)`}
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>
      {setOculta.error && <ErrorMessage error={setOculta.error} />}
    </>
  )
}

function Stat({ label, value, tone = '' }: { label: string; value: string | null; tone?: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-surface px-3 py-3 shadow-card sm:px-4">
      <p className="text-[11px] font-semibold text-muted">{label}</p>
      <p className={`mt-0.5 text-[13px] font-extrabold tracking-tight tabular-nums break-words sm:text-lg ${tone}`}>
        {value ?? <Skeleton className="h-5 w-20" />}
      </p>
    </div>
  )
}

function groupByDay(items: Transaction[]): [string, Transaction[]][] {
  const map = new Map<string, Transaction[]>()
  for (const t of items) {
    const l = map.get(t.data)
    if (l) l.push(t)
    else map.set(t.data, [t])
  }
  return [...map.entries()]
}
