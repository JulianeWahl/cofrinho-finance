import type { ReactNode } from 'react'

import { IconChevronDown } from '../icons'

export interface ChartColumn {
  key: string
  label: ReactNode
  /** números alinham à direita */
  numeric?: boolean
}

/**
 * "Ver como tabela": os mesmos dados do gráfico em tabela, fechada por padrão.
 * Para quem usa leitor de tela, quem prefere ler números ou quem não distingue as cores.
 */
export function ChartTable({
  caption,
  columns,
  rows,
}: {
  caption: string
  columns: ChartColumn[]
  rows: { key: string; cells: Record<string, ReactNode> }[]
}) {
  return (
    <details className="group mt-2">
      <summary className="summary-plain inline-flex min-h-11 items-center gap-1 rounded-badge text-caption font-normal text-text-subtle underline-offset-2 hover:text-text-muted hover:underline pointer-fine:min-h-0 pointer-fine:py-1">
        Ver como tabela
        <IconChevronDown className="size-3.5 transition-transform duration-fast group-open:rotate-180" />
      </summary>
      <div className="mt-2 max-h-72 overflow-auto rounded-control border border-border">
        <table className="w-full text-caption font-normal tabular-nums">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-surface-sunken text-text-muted">
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={`px-3 py-2 font-semibold ${c.numeric ? 'text-right' : 'text-left'}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.key}>
                {columns.map((c, i) =>
                  i === 0 ? (
                    <th key={c.key} scope="row" className="px-3 py-1.5 text-left font-normal text-text-muted">
                      {r.cells[c.key]}
                    </th>
                  ) : (
                    <td key={c.key} className={`px-3 py-1.5 ${c.numeric ? 'text-right' : ''}`}>
                      {r.cells[c.key]}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
