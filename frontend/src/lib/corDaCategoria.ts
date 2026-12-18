import { useMemo } from 'react'
import { useCategories } from '../api/hooks'
import type { Category } from '../api/types'

/**
 * Cor do tile de cada categoria pelo id: a dela, senão a do grupo. Sem nenhuma das duas,
 * null (o tile usa a cor padrão do ícone). As listas da API trazem só o id e o ícone da
 * categoria, por isso a cor vem daqui.
 */
export function coresPorCategoria(cats: Category[]): Map<number, string | null> {
  const porId = new Map(cats.map((c) => [c.id, c]))
  return new Map(
    cats.map((c) => [c.id, c.cor ?? (c.parentId != null ? (porId.get(c.parentId)?.cor ?? null) : null)]),
  )
}

export function useCorDaCategoria(): (id: number | null | undefined) => string | null {
  const { data } = useCategories()
  const mapa = useMemo(() => coresPorCategoria(data ?? []), [data])
  return (id) => (id == null ? null : (mapa.get(id) ?? null))
}
