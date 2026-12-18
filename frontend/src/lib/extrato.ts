import type { Transaction } from '../api/types'

/** Lançamentos agrupados pelo dia, na ordem em que vieram (a API já manda do mais novo para o mais antigo). */
export function groupByDay(items: Transaction[]): [string, Transaction[]][] {
  const map = new Map<string, Transaction[]>()
  for (const t of items) {
    const l = map.get(t.data)
    if (l) l.push(t)
    else map.set(t.data, [t])
  }
  return [...map.entries()]
}

/**
 * Quanto saiu no dia: só despesas de verdade (transferência entre contas e
 * lançamento oculto não contam), já convertidas pela função `valor`.
 */
export function gastoDoDia(ts: Transaction[], valor: (t: Transaction) => number): number {
  return ts.filter((t) => t.tipo === 'DESPESA' && !t.transferId && !t.oculta).reduce((s, t) => s + valor(t), 0)
}
