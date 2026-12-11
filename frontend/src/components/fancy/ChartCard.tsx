/*
 * From Uiverse.io by Cobp - https://uiverse.io/Cobp/selfish-hound-50
 * MIT License, Copyright (c) Cobp (Fabio Cobb)
 */
import './ChartCard.css'

import { useLayoutEffect, useMemo, useRef, useState } from 'react'

import { useHeatmap } from '../../api/hooks'
import type { DayAmount, ScopeParams } from '../../api/types'
import type { Money } from '../../lib/fx'
import { formatDayMonth } from '../../lib/money'
import { todayIso } from '../../lib/month'
import { usePersistentState } from '../../lib/usePersistentState'

const PERIODOS = [
  { id: '7D', dias: 7, nome: 'últimos 7 dias' },
  { id: '1M', dias: 30, nome: 'últimos 30 dias' },
  { id: '3M', dias: 90, nome: 'últimos 3 meses' },
  { id: '6M', dias: 182, nome: 'últimos 6 meses' },
  { id: '1A', dias: 365, nome: 'últimos 12 meses' },
] as const
type PeriodoId = (typeof PERIODOS)[number]['id']

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d + n)
  const pad = (v: number) => String(v).padStart(2, '0')
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`
}

/** Gasto acumulado dia a dia de `inicio` por `dias` dias. */
function acumulado(porDia: Map<string, number>, inicio: string, dias: number) {
  const out: { data: string; valor: number }[] = []
  let soma = 0
  for (let i = 0; i < dias; i++) {
    const data = addDays(inicio, i)
    soma += porDia.get(data) ?? 0
    out.push({ data, valor: soma })
  }
  return out
}

const PAD_X = 14
const PAD_TOP = 18
const PAD_BOTTOM = 12

/** Gasto acumulado do período escolhido contra o período anterior de mesmo tamanho. */
export function ChartCard({ params, ready, money }: { params: ScopeParams; ready: boolean; money: Money }) {
  const [periodoId, setPeriodoId] = usePersistentState<PeriodoId>('cf.chart.periodo', '1M')
  const periodo = PERIODOS.find((p) => p.id === periodoId) ?? PERIODOS[1]
  const [hoje] = useState(todayIso)
  const inicioAtual = addDays(hoje, -(periodo.dias - 1))
  const inicioAnterior = addDays(inicioAtual, -periodo.dias)
  const heatmap = useHeatmap(params, inicioAnterior, hoje, ready)

  const { atual, anterior } = useMemo(() => {
    const porDia = new Map<string, number>((heatmap.data?.dias ?? []).map((d: DayAmount) => [d.data, d.total]))
    return {
      atual: acumulado(porDia, inicioAtual, periodo.dias),
      anterior: acumulado(porDia, inicioAnterior, periodo.dias),
    }
  }, [heatmap.data, inicioAtual, inicioAnterior, periodo.dias])

  const totalAtual = atual.at(-1)?.valor ?? 0
  const totalAnterior = anterior.at(-1)?.valor ?? 0
  const variacao = totalAnterior > 0 ? ((totalAtual - totalAnterior) / totalAnterior) * 100 : null

  // o SVG usa o tamanho real em px para o traço não deformar
  const boxRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 300, h: 160 })
  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      if (width > 0 && height > 0) setBox({ w: width, h: height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const max = Math.max(totalAtual, totalAnterior, 1)
  const x = (i: number) => PAD_X + (i / Math.max(periodo.dias - 1, 1)) * (box.w - PAD_X * 2)
  const y = (v: number) => PAD_TOP + (1 - v / max) * (box.h - PAD_TOP - PAD_BOTTOM)
  const caminho = (serie: { valor: number }[]) =>
    serie.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p.valor).toFixed(1)}`).join(' ')

  const [hover, setHover] = useState<number | null>(null)
  const onMove = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const frac = (e.clientX - r.left - PAD_X) / Math.max(r.width - PAD_X * 2, 1)
    setHover(Math.min(periodo.dias - 1, Math.max(0, Math.round(frac * (periodo.dias - 1)))))
  }

  const animKey = `${periodo.id}-${heatmap.data ? 'ok' : 'vazio'}`
  const subiu = variacao !== null && variacao > 0

  return (
    <div className="cf-chart">
      <div className="cf-chart-card">
        <div className="cf-chart-tags" role="radiogroup" aria-label="Período">
          {PERIODOS.map((p) => (
            <label key={p.id} className="cf-chart-radio">
              <input
                type="radio"
                name="cf-chart-periodo"
                checked={p.id === periodo.id}
                onChange={() => setPeriodoId(p.id)}
              />
              <span className="cf-chart-name">{p.id}</span>
            </label>
          ))}
        </div>

        <div className="cf-chart-texts">
          <p className="cf-chart-label">Gastos nos {periodo.nome}</p>
          <p className="cf-chart-title">{heatmap.data ? money.format(totalAtual) : '—'}</p>
          <p className={`cf-chart-change ${subiu ? 'is-up' : variacao !== null ? 'is-down' : ''}`}>
            {variacao === null ? (
              'sem gastos no período anterior'
            ) : (
              <>
                <b>
                  {variacao > 0 ? '+' : ''}
                  {variacao.toFixed(1).replace('.', ',')}%
                </b>{' '}
                vs. período anterior ({money.format(totalAnterior)})
              </>
            )}
          </p>
        </div>

        <div className="cf-chart-legend">
          <span>
            <i style={{ background: 'var(--brand)' }} />
            Este período
          </span>
          <span>
            <i style={{ background: 'rgba(255,255,255,.45)' }} />
            Anterior
          </span>
        </div>

        <div
          ref={boxRef}
          className="cf-chart-lines"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <div className="cf-chart-grid" aria-hidden>
            <span />
            <span />
            <span />
            <span />
          </div>
          <svg viewBox={`0 0 ${box.w} ${box.h}`} role="img" aria-label={`Gasto acumulado: ${money.format(totalAtual)} nos ${periodo.nome}, contra ${money.format(totalAnterior)} no período anterior.`}>
            <defs>
              <linearGradient id="cf-chart-atual" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="var(--brand)" stopOpacity="0.15" />
                <stop offset="0.55" stopColor="var(--brand)" />
                <stop offset="1" stopColor="#ffd1e1" />
              </linearGradient>
              <linearGradient id="cf-chart-anterior" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#fff" stopOpacity="0.1" />
                <stop offset="0.5" stopColor="#fff" stopOpacity="0.45" />
                <stop offset="1" stopColor="#fff" stopOpacity="0.15" />
              </linearGradient>
            </defs>
            <g key={animKey}>
              <path
                className="cf-chart-path is-prev"
                d={caminho(anterior)}
                pathLength={1500}
                stroke="url(#cf-chart-anterior)"
                strokeWidth={2}
              />
              <path
                className="cf-chart-path"
                d={caminho(atual)}
                pathLength={1500}
                stroke="url(#cf-chart-atual)"
                strokeWidth={2.5}
              />
            </g>
            {hover !== null && (
              <g className="cf-chart-hover">
                <line
                  x1={x(hover)}
                  x2={x(hover)}
                  y1={PAD_TOP - 6}
                  y2={box.h}
                  stroke="rgba(255,255,255,.25)"
                  strokeWidth={1}
                />
                <circle cx={x(hover)} cy={y(anterior[hover].valor)} r={4} fill="#9a9aa3" stroke="#000" strokeWidth={2} />
                <circle cx={x(hover)} cy={y(atual[hover].valor)} r={5} fill="var(--brand)" stroke="#000" strokeWidth={2} />
              </g>
            )}
          </svg>
          {hover !== null && (
            <div
              className="cf-chart-tip"
              style={{ left: Math.min(Math.max(x(hover), 70), box.w - 70) }}
            >
              <div>
                <span>{formatDayMonth(atual[hover].data)}</span> {money.format(atual[hover].valor)}
              </div>
              <div>
                <span>{formatDayMonth(anterior[hover].data)}</span> {money.format(anterior[hover].valor)}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
