import type { ReactNode } from 'react'

import { SwatchMark } from './Swatch'
import type { Swatch } from './Swatch'

/** Legenda em HTML (texto na cor do texto, a amostra carrega a série). */
export function ChartLegend({ items }: { items: { key: string; label: ReactNode; swatch: Swatch }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-text-muted">
      {items.map((i) => (
        <li key={i.key} className="flex items-center gap-1.5">
          <SwatchMark kind={i.swatch} />
          {i.label}
        </li>
      ))}
    </ul>
  )
}
