/**
 * Nível de 0 (sem gasto) a 4 (dia mais caro). Escala pela raiz quadrada para um
 * único dia muito caro não apagar o resto do mês.
 */
export function heatLevel(total: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (total <= 0 || max <= 0) return 0
  const r = Math.sqrt(total / max)
  return r > 0.75 ? 4 : r > 0.5 ? 3 : r > 0.25 ? 2 : 1
}

/** Um tom só (o rosa da marca), do mais claro ao mais forte, com o texto que contrasta em cima. */
export const HEAT_CLASS = [
  'bg-heat-0 text-on-heat-0',
  'bg-heat-1 text-on-heat-1',
  'bg-heat-2 text-on-heat-2',
  'bg-heat-3 text-on-heat-3',
  'bg-heat-4 text-on-heat-4',
] as const

/** Coluna do primeiro dia do mês (segunda = 1 … domingo = 7). */
export const COL_START = ['col-start-1', 'col-start-2', 'col-start-3', 'col-start-4', 'col-start-5', 'col-start-6', 'col-start-7'] as const

/**
 * Para onde as setas levam no calendário: ←/→ um dia, ↑/↓ uma semana, Home/End
 * início e fim. Não passa do último dia que já aconteceu (`ultimo`).
 */
export function moverDia(i: number, key: string, ultimo: number): number | null {
  const destino =
    key === 'ArrowLeft' ? i - 1
    : key === 'ArrowRight' ? i + 1
    : key === 'ArrowUp' ? i - 7
    : key === 'ArrowDown' ? i + 7
    : key === 'Home' ? 0
    : key === 'End' ? ultimo
    : null
  if (destino === null) return null
  return Math.min(Math.max(destino, 0), ultimo)
}
