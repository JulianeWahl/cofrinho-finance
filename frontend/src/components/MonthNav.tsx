import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import { moverNaGrade } from '../lib/grade'
import { addMonths, currentMonth, monthLabel } from '../lib/month'
import { IconChevronLeft, IconChevronRight } from './icons'
import { Popover, usePopoverClose } from './ui'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const seta =
  'hit-44 flex size-8 items-center justify-center rounded-full text-text-muted transition-colors duration-fast hover:bg-fill hover:text-text disabled:opacity-40 disabled:hover:bg-transparent'

/**
 * ‹ Dezembro de 2026 ›: as setas andam um mês; clicar no nome abre a grade de meses
 * do ano (setas trocam o ano). Não deixa passar do mês corrente.
 */
export function MonthNav({ value, onChange, larga = false }: { value: string; onChange: (m: string) => void; larga?: boolean }) {
  const atual = currentMonth()
  const isCurrent = value >= atual
  const [aberto, setAberto] = useState(false)
  const rotulo = maiuscula(monthLabel(value))

  return (
    <div className={`items-center gap-1 rounded-full border border-border bg-surface p-1 shadow-raised ${larga ? 'flex justify-between sm:inline-flex sm:justify-start' : 'inline-flex'}`}>
      <button type="button" className={seta} onClick={() => onChange(addMonths(value, -1))} aria-label="Mês anterior">
        <IconChevronLeft className="size-4" />
      </button>
      <Popover
        open={aberto}
        onOpenChange={setAberto}
        title="Escolher o mês"
        trigger={(props) => (
          <button
            type="button"
            {...props}
            aria-label={`${rotulo}. Escolher outro mês`}
            className="hit-44 h-8 min-w-36 rounded-full px-2 text-center text-body font-semibold transition-colors duration-fast hover:bg-fill"
          >
            {rotulo}
          </button>
        )}
      >
        <MonthGrid value={value} max={atual} onPick={onChange} />
      </Popover>
      {/* anuncia o mês novo quando as setas mudam (o botão do meio já tem o nome) */}
      <span className="sr-only" aria-live="polite">
        {rotulo}
      </span>
      <button type="button" className={seta} onClick={() => onChange(addMonths(value, 1))} disabled={isCurrent} aria-label="Próximo mês">
        <IconChevronRight className="size-4" />
      </button>
      {!isCurrent && (
        <button
          type="button"
          onClick={() => onChange(atual)}
          className="hit-44 ml-1 h-8 rounded-full bg-brand-soft px-3 text-caption font-semibold text-brand-text transition-colors duration-fast hover:bg-fill"
        >
          Hoje
        </button>
      )}
    </div>
  )
}

/**
 * Grade 3×4 com os meses de um ano. O escolhido fica marcado (aria-pressed), o mês
 * atual tem contorno e diz "(mês atual)", os futuros ficam desabilitados. Setas andam
 * pela grade; escolher fecha o painel e o foco volta para o botão.
 */
export function MonthGrid({ value, max, onPick }: { value: string; max: string; onPick: (m: string) => void }) {
  const fechar = usePopoverClose()
  const [ano, setAno] = useState(Number(value.slice(0, 4)))
  const anoMax = Number(max.slice(0, 4))
  const botoes = useRef<(HTMLButtonElement | null)[]>([])
  const mes = (i: number) => `${ano}-${String(i + 1).padStart(2, '0')}`

  // abre com o foco no mês escolhido (depois do painel receber o foco)
  useEffect(() => {
    const id = requestAnimationFrame(() => botoes.current[Number(value.slice(5, 7)) - 1]?.focus())
    return () => cancelAnimationFrame(id)
  }, [value])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = botoes.current.findIndex((b) => b === document.activeElement)
    if (i < 0) return
    const destino = moverNaGrade(i, e.key, 12, 3)
    if (destino === null) return
    e.preventDefault()
    if (mes(destino) <= max) botoes.current[destino]?.focus()
  }

  return (
    <div className="space-y-3 pb-2">
      <div className="flex items-center justify-between">
        <button type="button" className={seta} onClick={() => setAno(ano - 1)} aria-label={`Ano anterior, ${ano - 1}`}>
          <IconChevronLeft className="size-4" />
        </button>
        <p className="text-title" aria-live="polite">
          {ano}
        </p>
        <button
          type="button"
          className={seta}
          onClick={() => setAno(ano + 1)}
          disabled={ano >= anoMax}
          aria-label={`Próximo ano, ${ano + 1}`}
        >
          <IconChevronRight className="size-4" />
        </button>
      </div>
      <div role="group" aria-label={`Meses de ${ano}`} className="grid grid-cols-3 gap-2" onKeyDown={onKeyDown}>
        {MESES.map((nome, i) => {
          const m = mes(i)
          const escolhido = m === value
          const hoje = m === max
          return (
            <button
              key={m}
              ref={(b) => {
                botoes.current[i] = b
              }}
              type="button"
              disabled={m > max}
              aria-pressed={escolhido}
              aria-current={hoje ? 'date' : undefined}
              aria-label={`${maiuscula(monthLabel(m))}${hoje ? ' (mês atual)' : ''}`}
              onClick={() => {
                onPick(m)
                fechar()
              }}
              className={`h-11 rounded-control text-body font-semibold capitalize transition-colors duration-fast disabled:opacity-40 ${
                escolhido
                  ? 'bg-text text-text-inverse'
                  : hoje
                    ? 'border border-brand text-brand-text hover:bg-fill'
                    : 'border border-transparent text-text hover:bg-fill disabled:hover:bg-transparent'
              }`}
            >
              {nome}
            </button>
          )
        })}
      </div>
    </div>
  )
}
