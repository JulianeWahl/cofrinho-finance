import { describe, expect, it } from 'vitest'

import type { CategoryDelta } from '../api/types'
import { rankCategories } from './categoryRanking'

const d = (categoryId: number, atual: number, anterior = 0): CategoryDelta => ({
  categoryId,
  nome: `Cat ${categoryId}`,
  icone: null,
  atual,
  anterior,
  diferenca: atual - anterior,
  variacaoPercentual: anterior > 0 ? ((atual - anterior) / anterior) * 100 : null,
})

describe('rankCategories', () => {
  it('ordena, calcula participação e barra relativa à maior', () => {
    const rows = rankCategories([d(1, 100), d(2, 300, 200)], 400)
    expect(rows.map((r) => r.categoryId)).toEqual([2, 1])
    expect(rows[0].percentual).toBe(75)
    expect(rows[0].barra).toBe(100)
    expect(rows[1].barra).toBeCloseTo(33.33, 1)
    expect(rows[0].variacao).toBe(50)
  })

  it('junta o excedente em "Outras"', () => {
    const cats = [d(1, 500), d(2, 400), d(3, 300), d(4, 20, 10), d(5, 10, 10)]
    const rows = rankCategories(cats, 1230, 4)
    expect(rows).toHaveLength(4)
    expect(rows[3]).toMatchObject({ categoryId: null, nome: 'Outras (2)', atual: 30, anterior: 20, variacao: 50 })
  })

  it('não cria "Outras" quando cabe tudo e ignora categorias sem gasto no mês', () => {
    const rows = rankCategories([d(1, 10), d(2, 0, 50)], 10, 6)
    expect(rows).toHaveLength(1)
    expect(rows[0].categoryId).toBe(1)
  })
})
