import type { Category, CategoryShare } from '../api/types'

export interface Slice {
  key: string
  nome: string
  total: number
  percentual: number
  /** índice da cor categórica; null = "Outros" (cinza) */
  colorSlot: number | null
}

/**
 * Prepara as fatias da rosca: as maiores {@code maxSlices} categorias e o resto em "Outros".
 *
 * A cor segue a CATEGORIA, não a posição no ranking: o slot vem da ordem fixa das
 * categorias do tipo (por id). Assim "Mercado" tem sempre a mesma cor, mês a mês.
 */
export function buildSlices(
  shares: CategoryShare[],
  allCategories: Category[],
  slotCount: number,
  maxSlices = 6,
): Slice[] {
  const ordered = [...allCategories].sort((a, b) => a.id - b.id)
  const slotOf = new Map(ordered.map((c, i) => [c.id, i % slotCount]))

  const sorted = [...shares].sort((a, b) => b.total - a.total)
  const head = sorted.length > maxSlices + 1 ? sorted.slice(0, maxSlices) : sorted
  const tail = sorted.slice(head.length)

  const slices: Slice[] = head.map((s) => ({
    key: String(s.categoryId),
    nome: s.nome,
    total: s.total,
    percentual: s.percentual,
    colorSlot: slotOf.get(s.categoryId) ?? null,
  }))
  if (tail.length > 0) {
    slices.push({
      key: 'outros',
      nome: `Outros (${tail.length})`,
      total: tail.reduce((acc, s) => acc + s.total, 0),
      percentual: Math.round(tail.reduce((acc, s) => acc + s.percentual, 0) * 100) / 100,
      colorSlot: null,
    })
  }
  return slices
}
