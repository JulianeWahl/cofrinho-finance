import { useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import type { DayAmount, Heatmap } from '../../api/types'
import type { Money as MoneyFx } from '../../lib/fx'
import { dayLabel, daysInMonth, isoWeekday, todayIso } from '../../lib/month'
import { Card, Empty, Money, QueryState, Skeleton } from '../ui'
import type { QueryLike } from '../ui'
import { COL_START, HEAT_CLASS, heatLevel, moverDia } from './heat'

const SEMANA = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
const SEMANA_NOME = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']

export function SpendingCalendar({ mes, query, money }: { mes: string; query: QueryLike<Heatmap>; money: MoneyFx }) {
  const data = query.data
  return (
    <Card
      title="Calendário de gastos"
      subtitle={
        data && data.total > 0 ? (
          <>
            Média de <Money value={money.value(data.mediaDiaria)} currency={money.currency} /> por dia
          </>
        ) : undefined
      }
      padding="sm"
      className="h-full sm:p-6"
    >
      <QueryState
        query={query}
        loading={<Skeleton className="block h-72 w-full rounded-control" />}
        isEmpty={(d) => d.total === 0}
        empty={<Empty>Nenhum gasto neste mês.</Empty>}
      >
        {(d) => <Calendario key={mes} mes={mes} data={d} money={money} />}
      </QueryState>
    </Card>
  )
}

function Calendario({ mes, data, money }: { mes: string; data: Heatmap; money: MoneyFx }) {
  const [hoje] = useState(todayIso)
  const [hover, setHover] = useState<DayAmount | null>(null)
  const [sel, setSel] = useState<DayAmount | null>(null)
  const lista = useRef<HTMLOListElement>(null)
  const fmt = (v: number) => <Money value={money.value(v)} currency={money.currency} />

  // o mês inteiro no calendário; os dias depois de hoje aparecem vazios (tracejados)
  const porData = new Map(data.dias.map((d) => [d.data, d]))
  const dias: DayAmount[] = Array.from({ length: daysInMonth(mes) }, (_, i) => {
    const iso = `${mes}-${String(i + 1).padStart(2, '0')}`
    return porData.get(iso) ?? { data: iso, total: 0, quantidade: 0 }
  })
  const max = Math.max(0, ...dias.map((d) => d.total))
  const ultimo = Math.max(0, dias.filter((d) => d.data <= hoje).length - 1)
  const topo = [...data.diasDaSemana].sort((a, b) => b.total - a.total)[0]
  const maxSemana = Math.max(0, ...data.diasDaSemana.map((w) => w.total))
  const detalhe = hover ?? sel ?? data.maiorGasto
  // só um dia entra no Tab; as setas andam entre eles
  const focoIso = sel?.data ?? data.maiorGasto?.data ?? dias[ultimo].data

  const onKeyDown = (e: KeyboardEvent<HTMLOListElement>) => {
    const i = dias.findIndex((d) => d.data === focoIso)
    const destino = moverDia(i, e.key, ultimo)
    if (destino === null) return
    e.preventDefault()
    setSel(dias[destino])
    lista.current?.querySelector<HTMLButtonElement>(`[data-dia="${dias[destino].data}"]`)?.focus()
  }

  const rotulo = (d: DayAmount) =>
    `${d.data === hoje ? 'Hoje, ' : ''}${dayLabel(d.data)}: ${
      d.total > 0 ? `${money.format(d.total)} em ${d.quantidade} gasto(s)` : 'sem gastos'
    }`

  return (
    <div className="flex flex-col gap-6 sm:flex-row">
      <div className="min-w-0 flex-1">
        <div className="grid grid-cols-7 gap-0.5 pb-1 text-center text-caption text-text-muted sm:gap-1" aria-hidden>
          {SEMANA.map((s, i) => (
            <span key={i}>{s}</span>
          ))}
        </div>
        <ol
          ref={lista}
          aria-label="Gastos por dia (use as setas para andar entre os dias)"
          onKeyDown={onKeyDown}
          className="grid grid-cols-7 gap-0.5 sm:gap-1"
        >
          {dias.map((d, i) => {
            const futuro = d.data > hoje
            const lvl = futuro ? 0 : heatLevel(d.total, max)
            const ativo = detalhe?.data === d.data
            return (
              <li key={d.data} className={i === 0 ? COL_START[isoWeekday(d.data) - 1] : undefined}>
                <button
                  type="button"
                  data-dia={d.data}
                  aria-label={rotulo(d)}
                  aria-current={d.data === hoje ? 'date' : undefined}
                  aria-pressed={sel?.data === d.data}
                  tabIndex={d.data === focoIso ? 0 : -1}
                  disabled={futuro}
                  onMouseEnter={() => setHover(d)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setSel(d)}
                  onClick={() => setSel(d)}
                  className={`flex h-11 w-full items-center justify-center rounded-badge text-caption tabular-nums transition-shadow duration-fast ${
                    futuro ? 'border border-dashed border-border-strong text-text-subtle' : HEAT_CLASS[lvl]
                  } ${d.data === hoje ? 'font-bold underline decoration-2 underline-offset-2' : ''} ${
                    ativo && !futuro ? 'ring-2 ring-text ring-offset-1 ring-offset-surface' : ''
                  }`}
                >
                  {Number(d.data.slice(8))}
                </button>
              </li>
            )
          })}
        </ol>
        <p className="mt-3 flex items-center justify-end gap-1 text-caption font-normal text-text-muted">
          <span>menos</span>
          {HEAT_CLASS.map((c, i) => (
            <span key={i} aria-hidden className={`size-3 rounded-sm ${c}`} />
          ))}
          <span>mais gasto</span>
        </p>
      </div>

      <div className="space-y-4 sm:w-52 sm:shrink-0">
        {detalhe && (
          <div className="rounded-control bg-fill p-3" aria-live="polite">
            <p className="text-caption text-text-muted">
              {hover || sel ? 'Dia selecionado' : 'Dia mais caro'}
              {detalhe.data === hoje ? ' · hoje' : ''}
            </p>
            <p className="mt-0.5 text-body font-semibold first-letter:uppercase">{dayLabel(detalhe.data)}</p>
            <p className="text-title tabular-nums">{fmt(detalhe.total)}</p>
            <p className="text-caption font-normal text-text-muted">
              {detalhe.quantidade === 0 ? 'sem gastos' : `${detalhe.quantidade} gasto(s)`}
            </p>
          </div>
        )}
        <div>
          {topo && topo.total > 0 && (
            <p className="mb-2 text-caption font-normal text-text-muted">
              <span className="font-semibold text-text first-letter:uppercase">{SEMANA_NOME[topo.diaSemana - 1]}</span> é o
              dia que mais pesa ({Math.round(topo.percentual)}%)
            </p>
          )}
          <ul className="space-y-1">
            {data.diasDaSemana.map((w) => (
              <li key={w.diaSemana} className="flex items-center gap-2 text-caption font-normal">
                <span className="w-8 font-semibold text-text-muted">{SEMANA_NOME[w.diaSemana - 1].slice(0, 3)}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-fill">
                  <span
                    className={`block h-full rounded-full ${w === topo ? 'bg-heat-4' : 'bg-heat-2'}`}
                    style={{ width: `${maxSemana > 0 ? (w.total / maxSemana) * 100 : 0}%` }}
                  />
                </span>
                <span className="w-20 text-right">{fmt(w.total)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
