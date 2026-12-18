import type { CategoryDelta } from '../api/types'

export interface RankRow {
  /** null na linha "Outras". */
  categoryId: number | null
  nome: string
  icone: string | null
  atual: number
  anterior: number
  /** null quando não havia gasto no mês anterior. */
  variacao: number | null
  /** participação no total do mês (0–100). */
  percentual: number
  /** largura da barra (0–100), relativa à maior linha. */
  barra: number
}

/**
 * As {@code max} maiores categorias do mês e, se sobrar, uma linha "Outras"
 * com o resto. Categorias que só existiam no mês anterior (atual = 0) ficam de fora.
 */
export function rankCategories(categorias: CategoryDelta[], total: number, max = 6): RankRow[] {
  const comGasto = categorias.filter((c) => c.atual > 0).sort((a, b) => b.atual - a.atual)
  const visiveis = comGasto.length > max ? comGasto.slice(0, max - 1) : comGasto
  const resto = comGasto.slice(visiveis.length)

  const rows: Omit<RankRow, 'percentual' | 'barra'>[] = visiveis.map((c) => ({
    categoryId: c.categoryId,
    nome: c.nome,
    icone: c.icone,
    atual: c.atual,
    anterior: c.anterior,
    variacao: c.variacaoPercentual,
  }))
  if (resto.length > 0) {
    const atual = resto.reduce((s, c) => s + c.atual, 0)
    const anterior = resto.reduce((s, c) => s + c.anterior, 0)
    rows.push({
      categoryId: null,
      nome: `Outras (${resto.length})`,
      icone: 'caixa',
      atual,
      anterior,
      variacao: anterior > 0 ? ((atual - anterior) / anterior) * 100 : null,
    })
  }

  const maior = Math.max(0, ...rows.map((r) => r.atual))
  return rows.map((r) => ({
    ...r,
    percentual: total > 0 ? (r.atual / total) * 100 : 0,
    barra: maior > 0 ? (r.atual / maior) * 100 : 0,
  }))
}
