import type { ReactNode } from 'react'

import { IconChevronDown } from '../icons'

export interface ChartColumn {
  key: string
  label: ReactNode
  /** números alinham à direita (algarismos de mesma largura vêm da tabela inteira) */
  numeric?: boolean
}

/** Célula com uma segunda linha menor e cinza embaixo (ex.: a data comparada). */
export interface CelulaDupla {
  principal: ReactNode
  sub: ReactNode
}

export interface ChartRow {
  key: string
  cells: Record<string, ReactNode | CelulaDupla>
  /** linha que resume um trecho (ex.: "17 a 23/12 · sem gastos"): o texto ocupa as colunas de número */
  resumo?: ReactNode
}

function ehDupla(v: unknown): v is CelulaDupla {
  return typeof v === 'object' && v !== null && 'principal' in v && 'sub' in v
}

function Conteudo({ v }: { v: ReactNode | CelulaDupla }) {
  if (!ehDupla(v)) return <>{v}</>
  return (
    <span className="flex flex-col">
      <span>{v.principal}</span>
      <span className="text-caption text-text-subtle">{v.sub}</span>
    </span>
  )
}

/**
 * "Ver como tabela": os mesmos dados do gráfico em tabela, fechada por padrão.
 * Para quem usa leitor de tela, quem prefere ler números ou quem não distingue as cores.
 *
 * Uma peça só para todas as tabelas: cantos arredondados, cabeçalho fixo, separação
 * sutil, barra de rolagem fina (scroll-fino), números à direita e tabulares, e uma
 * linha de total fixa embaixo. As cores e os sinais (+ verde, − vermelho) vêm do
 * próprio <Money tone> de cada célula.
 */
export function ChartTable({
  caption,
  columns,
  rows,
  total,
}: {
  caption: string
  columns: ChartColumn[]
  rows: ChartRow[]
  /** linha final em destaque; a chave da 1ª coluna é o rótulo (padrão "Total") */
  total?: Record<string, ReactNode>
}) {
  const [primeira, ...resto] = columns
  return (
    <details className="group mt-2">
      <summary className="summary-plain inline-flex min-h-11 items-center gap-1 rounded-badge text-caption font-normal text-text-subtle underline-offset-2 hover:text-text-muted hover:underline pointer-fine:min-h-0 pointer-fine:py-1">
        Ver como tabela
        <IconChevronDown className="size-3.5 transition-transform duration-fast group-open:rotate-180" />
      </summary>
      <div
        className="scroll-fino mt-2 max-h-80 overflow-auto rounded-panel border border-border bg-surface"
        tabIndex={0}
        role="region"
        aria-label={caption}
      >
        <table className="w-full border-separate border-spacing-0 text-body tabular-nums">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={`sticky top-0 z-10 border-b border-border bg-surface-sunken px-4 py-2.5 text-caption font-semibold text-text-muted ${
                    c.numeric ? 'text-right' : 'text-left'
                  }`}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, n) => (
              <tr key={r.key} className="even:bg-fill/40">
                <th
                  scope="row"
                  className={`whitespace-nowrap px-4 py-2.5 text-left font-normal text-text ${n > 0 ? 'border-t border-border/60' : ''}`}
                >
                  <Conteudo v={r.cells[primeira.key]} />
                </th>
                {r.resumo !== undefined ? (
                  <td colSpan={resto.length} className={`px-4 py-2.5 text-right text-text-subtle ${n > 0 ? 'border-t border-border/60' : ''}`}>
                    {r.resumo}
                  </td>
                ) : (
                  resto.map((c) => (
                    <td
                      key={c.key}
                      className={`px-4 py-2.5 align-top ${c.numeric ? 'text-right' : ''} ${n > 0 ? 'border-t border-border/60' : ''}`}
                    >
                      <Conteudo v={r.cells[c.key]} />
                    </td>
                  ))
                )}
              </tr>
            ))}
          </tbody>
          {total && (
            <tfoot>
              <tr>
                <th
                  scope="row"
                  className="sticky bottom-0 whitespace-nowrap border-t-2 border-border-strong bg-surface-sunken px-4 py-3 text-left font-semibold text-text"
                >
                  {total[primeira.key] ?? 'Total'}
                </th>
                {resto.map((c) => (
                  <td
                    key={c.key}
                    className={`sticky bottom-0 border-t-2 border-border-strong bg-surface-sunken px-4 py-3 font-semibold ${
                      c.numeric ? 'text-right' : ''
                    }`}
                  >
                    {total[c.key]}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </details>
  )
}
