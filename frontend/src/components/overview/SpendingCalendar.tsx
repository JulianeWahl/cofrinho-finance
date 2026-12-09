import { useState } from 'react'

import type { DayAmount, Heatmap } from '../../api/types'
import type { Money } from '../../lib/fx'
import { dayLabel, daysInMonth, isoWeekday, todayIso } from '../../lib/month'
import { Card, Empty, ErrorMessage, Spinner } from '../ui'

const SEMANA = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
const SEMANA_NOME = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']

/**
 * Nível de 0 (sem gasto) a 4 (dia mais caro). Escala pela raiz quadrada para um
 * único dia muito caro não apagar o resto do mês.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function heatLevel(total: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (total <= 0 || max <= 0) return 0
  const r = Math.sqrt(total / max)
  return r > 0.75 ? 4 : r > 0.5 ? 3 : r > 0.25 ? 2 : 1
}

/** Uma cor (o rosa da marca), do mais claro ao mais escuro. */
const LEVEL_BG = [
  'bg-surface-2',
  'bg-[color-mix(in_oklab,var(--brand)_18%,var(--surface))]',
  'bg-[color-mix(in_oklab,var(--brand)_38%,var(--surface))]',
  'bg-[color-mix(in_oklab,var(--brand)_62%,var(--surface))]',
  'bg-brand',
]
const LEVEL_TEXT = ['text-muted', 'text-ink', 'text-ink', 'text-on-brand', 'text-on-brand']

export function SpendingCalendar({
  mes,
  data,
  money,
  isLoading,
  error,
}: {
  mes: string
  data?: Heatmap
  money: Money
  isLoading: boolean
  error: unknown
}) {
  const [hover, setHover] = useState<DayAmount | null>(null)
  const [hoje] = useState(todayIso)

  if (error) return <Card title="Calendário de gastos"><ErrorMessage error={error} /></Card>
  if (isLoading || !data) return <Card title="Calendário de gastos"><Spinner /></Card>

  // o mês inteiro no calendário; os dias depois de hoje aparecem vazios (tracejados)
  const porData = new Map(data.dias.map((d) => [d.data, d]))
  const dias: DayAmount[] = Array.from({ length: daysInMonth(mes) }, (_, i) => {
    const iso = `${mes}-${String(i + 1).padStart(2, '0')}`
    return porData.get(iso) ?? { data: iso, total: 0, quantidade: 0 }
  })
  const max = Math.max(0, ...dias.map((d) => d.total))
  const vazios = isoWeekday(dias[0].data) - 1
  const topo = [...data.diasDaSemana].sort((a, b) => b.total - a.total)[0]
  const maxSemana = Math.max(0, ...data.diasDaSemana.map((w) => w.total))
  const detalhe = hover ?? data.maiorGasto

  return (
    <Card
      title="Calendário de gastos"
      subtitle={data.total > 0 ? `Média de ${money.format(data.mediaDiaria)} por dia` : undefined}
      className="h-full"
    >
      {data.total === 0 ? (
        <Empty>Nenhum gasto neste mês.</Empty>
      ) : (
        <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,13rem)]">
          <div>
            <div className="grid grid-cols-7 gap-1.5 text-center" role="grid" aria-label="Gastos por dia">
              {SEMANA.map((s, i) => (
                <span key={i} className="pb-1 text-[11px] font-semibold text-muted" aria-hidden>
                  {s}
                </span>
              ))}
              {Array.from({ length: vazios }, (_, i) => (
                <span key={`v${i}`} />
              ))}
              {dias.map((d) => {
                const futuro = d.data > hoje
                const lvl = futuro ? 0 : heatLevel(d.total, max)
                const label = `${dayLabel(d.data)}: ${d.total > 0 ? `${money.format(d.total)} em ${d.quantidade} gasto(s)` : 'sem gastos'}`
                return (
                  <button
                    key={d.data}
                    type="button"
                    aria-label={label}
                    title={label}
                    disabled={futuro}
                    onMouseEnter={() => setHover(d)}
                    onFocus={() => setHover(d)}
                    onClick={() => setHover(d)}
                    onMouseLeave={() => setHover(null)}
                    className={`flex aspect-square items-center justify-center rounded-lg text-[11px] font-semibold tabular-nums transition-transform hover:scale-110 ${
                      futuro ? 'border border-dashed border-line text-faint' : `${LEVEL_BG[lvl]} ${LEVEL_TEXT[lvl]}`
                    } ${d.data === hoje ? 'ring-2 ring-ink/70' : ''} ${hover?.data === d.data ? 'ring-2 ring-brand' : ''}`}
                  >
                    {Number(d.data.slice(8))}
                  </button>
                )
              })}
            </div>
            <div className="mt-3 flex items-center justify-end gap-1 text-[11px] text-muted" aria-hidden>
              menos
              {LEVEL_BG.map((c, i) => (
                <span key={i} className={`size-3 rounded ${c}`} />
              ))}
              mais
            </div>
          </div>

          <div className="space-y-4">
            {detalhe && (
              <div className="rounded-2xl bg-surface-2 p-3" aria-live="polite">
                <p className="text-[11px] font-semibold text-muted">{hover ? 'Dia selecionado' : 'Dia mais caro'}</p>
                <p className="mt-0.5 text-sm font-semibold first-letter:uppercase">{dayLabel(detalhe.data)}</p>
                <p className="text-lg font-extrabold tabular-nums">{money.format(detalhe.total)}</p>
                <p className="text-[11px] text-muted">
                  {detalhe.quantidade === 0 ? 'sem gastos' : `${detalhe.quantidade} gasto(s)`}
                </p>
              </div>
            )}
            <div>
              {topo && topo.total > 0 && (
                <p className="mb-2 text-xs text-muted">
                  <span className="font-semibold text-ink first-letter:uppercase">{SEMANA_NOME[topo.diaSemana - 1]}</span> é o dia que
                  mais pesa ({Math.round(topo.percentual)}%)
                </p>
              )}
              <ul className="space-y-1">
                {data.diasDaSemana.map((w) => (
                  <li key={w.diaSemana} className="flex items-center gap-2 text-[11px]">
                    <span className="w-7 font-semibold text-muted">{SEMANA_NOME[w.diaSemana - 1].slice(0, 3)}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                      <span
                        className={`block h-full rounded-full ${w === topo ? 'bg-brand' : 'bg-[color-mix(in_oklab,var(--brand)_45%,var(--surface))]'}`}
                        style={{ width: `${maxSemana > 0 ? (w.total / maxSemana) * 100 : 0}%` }}
                      />
                    </span>
                    <span className="w-20 text-right tabular-nums">{money.format(w.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </Card>
  )
}
