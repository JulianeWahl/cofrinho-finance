import type { ReactNode } from 'react'

import type { SignMode } from '../../lib/money'
import { Money } from '../ui'
import { SwatchMark } from './Swatch'
import type { Swatch } from './Swatch'

export interface TooltipRow {
  key: string
  label: ReactNode
  /** já na moeda de exibição */
  value: number
  swatch?: Swatch
  /** "always" para entradas (+) e saídas (−); o sinal carrega o significado */
  sign?: SignMode
  /** pinta de verde/vermelho (sempre com sinal junto) */
  tone?: boolean
}

/**
 * A dica que aparece ao passar o mouse (ou o foco do teclado) num gráfico.
 * Superfície de sobreposição, valores pelo <Money> (sinal, moeda e "esconder valores").
 */
export function ChartTooltip({
  title,
  rows,
  currency,
  note,
}: {
  title: ReactNode
  rows: TooltipRow[]
  currency: string
  note?: ReactNode
}) {
  return (
    <div className="min-w-44 rounded-control border border-border bg-surface-overlay px-3 py-2.5 text-caption text-text shadow-overlay">
      <p className="mb-1.5 font-semibold">{title}</p>
      <dl className="space-y-1">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center justify-between gap-4">
            <dt className="flex items-center gap-1.5 font-normal text-text-muted">
              {r.swatch && <SwatchMark kind={r.swatch} />}
              {r.label}
            </dt>
            <dd className="font-semibold">
              <Money value={r.value} currency={currency} sign={r.sign} tone={r.tone} />
            </dd>
          </div>
        ))}
      </dl>
      {note && <p className="mt-1.5 font-normal text-text-subtle">{note}</p>}
    </div>
  )
}
