import { useEffect, useId, useMemo, useState } from 'react'
import type { ComponentType, ReactNode, SVGProps } from 'react'

import { useCategoryTree, useSetOculta, useTransactionsInfinite, useTransactionTotals } from '../api/hooks'
import type { TransactionFilters } from '../api/hooks'
import type { Tipo, Transaction } from '../api/types'
import { useScope } from '../app/scope'
import { MonthNav } from '../components/MonthNav'
import { CategorySelect } from '../components/transactions/CategorySelect'
import { TransactionRow } from '../components/transactions/TransactionRow'
import { TrocarCategoria } from '../components/transactions/TrocarCategoria'
import { IconArrowIn, IconArrowOut, IconFilter, IconImport, IconList, IconSearch } from '../components/icons'
import { Badge, Button, ButtonLink, Card, Dialog, EmptyState, ErrorState, inputClass, Menu, Money, MoneyList, PageHeader, Segmented, Skeleton, Switch } from '../components/ui'
import { somaPorMoeda, useConversor } from '../lib/fx'
import { groupByDay } from '../lib/extrato'
import { idsDePagamentoDeFatura } from '../lib/pagamentoDeFatura'
import { currentMonth, monthLabel, monthRange, relativeDayLabel, todayIso } from '../lib/month'
import { href, replaceQuery, useRouteQuery } from '../lib/router'
import { ConversaoDica, NoAccounts, ScopeGate } from './common'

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
        title="Extrato"
        subtitle="Tudo o que entrou e saiu, dia a dia."
        actions={
          <ButtonLink href={href('/config', { secao: 'importar' })} icon={IconImport}>
            Importar extrato
          </ButtonLink>
        }
      />
      <ScopeGate empty={<NoAccounts />}>
        <TransactionsContent />
      </ScopeGate>
    </>
  )
}

function TransactionsContent() {
  const { paramsLista, ready, display, moedasDoEscopo, accounts } = useScope()
  const [f, setF] = useFilters()
  const tree = useCategoryTree()
  const conv = useConversor(display)
  const setOculta = useSetOculta()
  const [trocando, setTrocando] = useState<Transaction | null>(null)
  // o gatinho de cada conta, ao lado do nome dela em cada linha
  const gatinhoDe = (id: number) => accounts.find((a) => a.id === id)?.gatinho
  const [hoje] = useState(todayIso)
  const idOcultas = useId()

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
    ...paramsLista,
    ...periodo,
    q: f.q || undefined,
    categoryId: f.cat,
    tipo: f.tipo === 'TODOS' ? undefined : f.tipo,
    ocultas: f.ocultas,
  }
  const list = useTransactionsInfinite(filters, ready)
  const totals = useTransactionTotals(filters, ready)

  const items = useMemo(() => list.data?.pages.flatMap((p) => p.content) ?? [], [list.data])
  const pagamentosDeFatura = useMemo(() => idsDePagamentoDeFatura(items, accounts), [items, accounts])
  const total = list.data?.pages[0]?.totalElements ?? 0
  const porDia = useMemo(() => groupByDay(items), [items])
  // totais por moeda; com "Tudo em", convertidos e somados (nunca soma moeda crua)
  const porMoeda = totals.data?.porMoeda ?? []
  const quantidade = porMoeda.reduce((s, t) => s + t.quantidade, 0)
  const receitas = somaPorMoeda(porMoeda.map((t) => ({ valor: t.receitas, moeda: t.moeda })), conv)
  const despesas = somaPorMoeda(porMoeda.map((t) => ({ valor: -t.despesas, moeda: t.moeda })), conv)

  const filtrando = !!(f.q || f.cat || f.tipo !== 'TODOS' || f.ocultas || f.todo)
  const limpar = () => replaceQuery({ mes: f.mes === currentMonth() ? undefined : f.mes })
  const ativos = [f.cat, f.tipo !== 'TODOS', f.ocultas, f.todo].filter(Boolean).length
  const [folha, setFolha] = useState(false)

  const controles = (
    <>
      <Segmented
        label="Período"
        value={f.todo ? 'tudo' : 'mes'}
        onChange={(v) => setF({ todo: v === 'tudo' })}
        options={[
          { value: 'mes', label: 'Por mês' },
          { value: 'tudo', label: 'Tudo' },
        ]}
      />
      {!f.todo && (
        <span className="max-lg:hidden">
          <MonthNav value={f.mes} onChange={(mes) => setF({ mes })} />
        </span>
      )}
      <Menu<TipoFiltro>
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
      <span className="flex min-h-11 items-center gap-2 pointer-fine:min-h-9">
        <Switch id={idOcultas} checked={f.ocultas} onCheckedChange={(ocultas) => setF({ ocultas })} />
        <label htmlFor={idOcultas} className="cursor-pointer text-body font-medium text-text-muted">
          Ocultas
        </label>
      </span>
      {filtrando && (
        <Button variant="ghost" onClick={limpar}>
          Limpar filtros
        </Button>
      )}
    </>
  )

  return (
    <>
      {/* computador: tudo numa linha; celular: busca + botão "Filtros (N)" que abre uma folha */}
      <section aria-label="Filtros" className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 basis-full sm:basis-60">
          <span className="sr-only">Buscar nas transações</span>
          <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" />
          <input
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar, por exemplo mercado ou uber"
            className={`${inputClass} w-full rounded-full pl-9`}
          />
        </label>
        <div className="hidden flex-wrap items-center gap-2 lg:flex">{controles}</div>
        <div className="flex w-full items-center gap-2 lg:hidden">
          <Button icon={IconFilter} onClick={() => setFolha(true)} aria-haspopup="dialog">
            {ativos ? `Filtros (${ativos})` : 'Filtros'}
          </Button>
          {!f.todo && <MonthNav value={f.mes} onChange={(mes) => setF({ mes })} />}
        </div>
      </section>
      <Dialog open={folha} title="Filtros" onClose={() => setFolha(false)}>
        <div className="flex flex-col items-start gap-4">{controles}</div>
      </Dialog>

      <section aria-label="Totais" className="grid grid-cols-3 overflow-hidden rounded-card border border-border fundo-card shadow-raised">
        <Total icone={IconList} label="Lançamentos" loading={totals.isPending} info={<ConversaoDica moedas={moedasDoEscopo} para={display} />}>
          {quantidade}
        </Total>
        <Total icone={IconArrowIn} label="Entrou" loading={totals.isPending}>
          <ValoresComSinal totais={receitas} vazia={display ?? moedasDoEscopo[0]} />
        </Total>
        <Total icone={IconArrowOut} label="Saiu" loading={totals.isPending} ultima>
          <ValoresComSinal totais={despesas} vazia={display ?? moedasDoEscopo[0]} />
        </Total>
      </section>

      <Card
        padding="none"
        title={f.todo ? 'Todo o período' : <span className="first-letter:uppercase">{monthLabel(f.mes)}</span>}
        subtitle={list.data ? `${total} ${total === 1 ? 'lançamento' : 'lançamentos'}${f.q ? ` com "${f.q}"` : ''}` : undefined}
      >
        {list.error && list.data === undefined ? (
          <div className="px-5 pb-5">
            <ErrorState error={list.error} onRetry={() => void list.refetch()} retrying={list.isRefetching} />
          </div>
        ) : list.isPending ? (
          <ul className="divide-y divide-border" aria-label="Carregando transações">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <li key={i} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <Skeleton className="size-10 rounded-control" />
                <span className="flex-1">
                  <Skeleton className="h-4 w-1/2" />
                </span>
                <Skeleton className="h-4 w-20" />
              </li>
            ))}
          </ul>
        ) : items.length === 0 ? (
          <EmptyState
            cena="busca"
            title="Nada por aqui"
            action={
              filtrando ? (
                <Button onClick={limpar}>Limpar filtros</Button>
              ) : (
                <ButtonLink href={href('/config', { secao: 'importar' })} icon={IconImport}>
                  Importar extrato
                </ButtonLink>
              )
            }
          >
            {filtrando ? 'Nenhuma transação com esses filtros.' : 'Nenhuma transação neste mês ainda.'}
          </EmptyState>
        ) : (
          <div className={list.isPlaceholderData ? 'opacity-60 transition-opacity duration-base' : ''}>
            {porDia.map(([dia, ts]) => {
              const gastos = somaPorMoeda(
                ts.filter((t) => t.tipo === 'DESPESA' && !t.transferId && !t.oculta).map((t) => ({ valor: t.valor, moeda: t.moeda })),
                conv,
              )
              return (
                <section key={dia} aria-label={relativeDayLabel(dia)}>
                  <h3 className="sticky top-30 z-10 flex items-center justify-between border-y border-border bg-surface-sunken px-4 py-1.5 lg:top-16 text-caption text-text-muted sm:px-5">
                    <span className="flex items-center gap-2 first-letter:uppercase">
                      {relativeDayLabel(dia)}
                      {dia > hoje && <Badge tone="info">previsto</Badge>}
                    </span>
                    {gastos.length > 0 && (
                      <span className="flex items-baseline gap-1 font-normal">
                        {dia > hoje ? 'vai sair' : 'saiu'} <MoneyList totais={gastos} />
                      </span>
                    )}
                  </h3>
                  <ul className="divide-y divide-border">
                    {ts.map((t) => (
                      <TransactionRow
                        key={t.id}
                        t={t}
                        pagamentoDeFatura={pagamentosDeFatura.has(t.id)}
                        gatinhoDaConta={gatinhoDe(t.accountId)}
                        exibir={conv}
                        busy={setOculta.isPending && setOculta.variables?.id === t.id}
                        onToggleOculta={(x) => setOculta.mutate({ id: x.id, oculta: !x.oculta })}
                        onTrocarCategoria={setTrocando}
                      />
                    ))}
                  </ul>
                </section>
              )
            })}
            <p className="sr-only" aria-live="polite">
              {items.length} de {total} lançamentos carregados
            </p>
            {list.hasNextPage && (
              <div className="border-t border-border p-4 text-center">
                <Button onClick={() => list.fetchNextPage()} loading={list.isFetchingNextPage}>
                  {list.isFetchingNextPage ? 'Carregando…' : `Carregar mais (${total - items.length} restantes)`}
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>
      {setOculta.error ? <ErrorState error={setOculta.error} /> : null}
      {trocando && <TrocarCategoria key={trocando.id} t={trocando} onClose={() => setTrocando(null)} />}
    </>
  )
}

/** Entrou/saiu: um valor por moeda (ou um só, convertido), com sinal. */
function ValoresComSinal({ totais, vazia }: { totais: [string, number][]; vazia: string | undefined }) {
  // nada no período: zero na moeda das contas vistas (nunca R$ numa conta em euro)
  if (totais.length === 0) return <Money value={0} currency={vazia ?? 'BRL'} />
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      {totais.map(([m, v]) => (
        <Money key={m} value={v} currency={m} sign="always" tone />
      ))}
    </span>
  )
}

/** Uma célula da faixa de totais (divisória fina à direita, menos na última). */
function Total({
  icone: Icone,
  label,
  loading,
  ultima = false,
  info,
  children,
}: {
  icone: ComponentType<SVGProps<SVGSVGElement>>
  label: string
  loading: boolean
  ultima?: boolean
  info?: ReactNode
  children: ReactNode
}) {
  return (
    <div className={`min-w-0 p-3 sm:p-5 ${ultima ? '' : 'border-r border-border'}`}>
      <p className="flex items-center gap-1.5 text-caption text-text-muted">
        <Icone className="size-4 shrink-0 max-sm:hidden" />
        {label}
        {info}
      </p>
      <div className="mt-1 text-body font-semibold tabular-nums sm:text-title">{loading ? <Skeleton className="h-6 w-20" /> : children}</div>
    </div>
  )
}
