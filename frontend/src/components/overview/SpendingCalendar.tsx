import { useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import type { DayAmount, Heatmap } from '../../api/types'
import type { Money as MoneyFx } from '../../lib/fx'
import { dayLabel, daysInMonth, isoWeekday, todayIso } from '../../lib/month'
import { Card, Empty, Money, QueryState, Skeleton, Tooltip } from '../ui'
import type { QueryLike } from '../ui'
import { COL_START, HEAT_CLASS, heatLevel, moverDia } from './heat'

const SEMANA = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
const SEMANA_NOME = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']

/** tooltip das colunas das pontas preso na borda, para não sair do cartão (nem da tela no celular) */
const alinhar = (diaDaSemana: number) => (diaDaSemana <= 2 ? 'start' : diaDaSemana >= 6 ? 'end' : 'center')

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
      className="sm:p-6"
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

/** "1 gasto", "2 gastos". */
const gastos = (n: number) => `${n} ${n === 1 ? 'gasto' : 'gastos'}`

/**
 * Selecionar é escolher (clique, Enter ou Espaço): o anel e o painel ficam no dia até
 * escolher outro, e Esc volta para o "dia mais caro". Passar o mouse NÃO muda nada: só
 * realça o quadrado e mostra a dica com data e valor. Assim o painel não pisca ao
 * atravessar o espaço entre os dias.
 */
function Calendario({ mes, data, money }: { mes: string; data: Heatmap; money: MoneyFx }) {
  const [hoje] = useState(todayIso)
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
  const maisCaro = data.maiorGasto?.data
  const detalhe = sel ?? data.maiorGasto
  // só um dia entra no Tab; as setas andam entre eles (andar não seleciona: Enter ou Espaço selecionam)
  const [foco, setFoco] = useState<string>(() => maisCaro ?? dias[ultimo].data)

  const onKeyDown = (e: KeyboardEvent<HTMLOListElement>) => {
    if (e.key === 'Escape') {
      if (sel) {
        e.preventDefault()
        setSel(null)
      }
      return
    }
    const i = dias.findIndex((d) => d.data === foco)
    const destino = moverDia(i, e.key, ultimo)
    if (destino === null) return
    e.preventDefault()
    setFoco(dias[destino].data)
    lista.current?.querySelector<HTMLButtonElement>(`[data-dia="${dias[destino].data}"]`)?.focus()
  }

  const resumo = (d: DayAmount) => (d.total > 0 ? `${money.format(d.total)} em ${gastos(d.quantidade)}` : 'sem gastos')
  const rotulo = (d: DayAmount) =>
    `${d.data === hoje ? 'Hoje, ' : ''}${dayLabel(d.data)}: ${resumo(d)}${d.data === maisCaro ? ' (dia mais caro)' : ''}`

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="grid grid-cols-7 gap-0.5 pb-1 text-center text-caption text-text-muted sm:gap-1" aria-hidden>
            {SEMANA.map((s, i) => (
              <span key={i}>{s}</span>
            ))}
          </div>
          <ol
            ref={lista}
            aria-label="Gastos por dia (setas andam entre os dias, Enter escolhe, Esc volta para o dia mais caro)"
            onKeyDown={onKeyDown}
            className="grid grid-cols-7 gap-0.5 sm:gap-1"
          >
            {dias.map((d, i) => {
              const futuro = d.data > hoje
              const lvl = futuro ? 0 : heatLevel(d.total, max)
              const escolhido = sel?.data === d.data
              const botao = (
                <button
                  type="button"
                  data-dia={d.data}
                  aria-label={rotulo(d)}
                  aria-current={d.data === hoje ? 'date' : undefined}
                  aria-pressed={escolhido}
                  tabIndex={d.data === foco ? 0 : -1}
                  disabled={futuro}
                  onFocus={() => setFoco(d.data)}
                  onClick={() => setSel(d)}
                  className={`relative flex h-11 w-full items-center justify-center rounded-badge text-caption tabular-nums transition-shadow duration-fast ${
                    futuro ? 'border border-dashed border-border-strong text-text-subtle' : HEAT_CLASS[lvl]
                  } ${d.data === hoje ? 'font-bold underline decoration-2 underline-offset-2' : ''} ${
                    futuro ? '' : escolhido ? 'ring-2 ring-text ring-offset-1 ring-offset-surface' : 'hover:ring-2 hover:ring-border-strong'
                  }`}
                >
                  {Number(d.data.slice(8))}
                  {/* dia mais caro: pontinho no canto, na cor do número (não confunde com o anel da seleção) */}
                  {d.data === maisCaro && <span aria-hidden className="absolute top-1 right-1 size-1.5 rounded-full bg-current" />}
                </button>
              )
              return (
                <li key={d.data} className={i === 0 ? COL_START[isoWeekday(d.data) - 1] : undefined}>
                  {futuro ? (
                    botao
                  ) : (
                    <Tooltip side="top" align={alinhar(isoWeekday(d.data))} label={`${dayLabel(d.data)} · ${resumo(d)}`}>
                      {botao}
                    </Tooltip>
                  )}
                </li>
              )
            })}
          </ol>
          <p className="mt-3 flex flex-wrap items-center justify-end gap-1 text-caption font-normal text-text-muted">
            <span className="mr-auto inline-flex items-center gap-1.5">
              <span aria-hidden className="size-1.5 rounded-full bg-text-muted" /> dia mais caro
            </span>
            <span>menos</span>
            {HEAT_CLASS.map((c, i) => (
              <span key={i} aria-hidden className={`size-3 rounded-sm ${c}`} />
            ))}
            <span>mais gasto</span>
          </p>
        </div>

        {detalhe && (
          <div className="sm:w-52 sm:shrink-0">
            {/* altura fixa: trocar de dia não empurra nada (o nome do dia não quebra linha) */}
            <div className="h-28 overflow-hidden rounded-control bg-fill p-3" aria-live="polite">
              <p className="truncate text-caption text-text-muted">
                {sel ? 'Dia selecionado' : 'Dia mais caro'}
                {detalhe.data === hoje ? ' · hoje' : ''}
                {sel && sel.data === maisCaro ? ' · o mais caro' : ''}
              </p>
              <p className="mt-0.5 truncate text-body font-semibold first-letter:uppercase">{dayLabel(detalhe.data)}</p>
              <p className="truncate text-title tabular-nums">{fmt(detalhe.total)}</p>
              <p className="truncate text-caption font-normal text-text-muted">
                {detalhe.quantidade === 0 ? 'sem gastos' : gastos(detalhe.quantidade)}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* os dias da semana embaixo, na largura toda: o cartão não fica mais alto que o vizinho */}
      <div className="border-t border-border pt-4">
        {topo && topo.total > 0 && (
          <p className="mb-2 text-caption font-normal text-text-muted">
            <span className="font-semibold text-text first-letter:uppercase">{SEMANA_NOME[topo.diaSemana - 1]}</span> é o
            dia que mais pesa ({Math.round(topo.percentual)}%)
          </p>
        )}
        <ul className="grid gap-x-6 gap-y-1 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-4">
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
  )
}
