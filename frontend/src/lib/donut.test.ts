import { describe, expect, it } from 'vitest'

import type { Category, CategoryShare } from '../api/types'
import { buildSlices } from './donut'

const cats: Category[] = [
  { id: 3, nome: 'Transporte', tipo: 'DESPESA', parentId: null, icone: null },
  { id: 1, nome: 'Mercado', tipo: 'DESPESA', parentId: null, icone: null },
  { id: 2, nome: 'Restaurante', tipo: 'DESPESA', parentId: null, icone: null },
]

const share = (categoryId: number, nome: string, total: number, percentual: number): CategoryShare => ({
  categoryId,
  nome,
  total,
  percentual,
})

describe('buildSlices', () => {
  it('cor segue a categoria (ordem por id), não o ranking', () => {
    const a = buildSlices([share(3, 'Transporte', 90, 90), share(1, 'Mercado', 10, 10)], cats, 7)
    const b = buildSlices([share(1, 'Mercado', 90, 90), share(3, 'Transporte', 10, 10)], cats, 7)
    const slotOf = (s: typeof a, nome: string) => s.find((x) => x.nome === nome)!.colorSlot

    expect(slotOf(a, 'Mercado')).toBe(0)
    expect(slotOf(a, 'Transporte')).toBe(2)
    expect(slotOf(b, 'Mercado')).toBe(slotOf(a, 'Mercado'))
    expect(slotOf(b, 'Transporte')).toBe(slotOf(a, 'Transporte'))
  })

  it('ordena do maior para o menor', () => {
    const s = buildSlices([share(1, 'Mercado', 10, 10), share(2, 'Restaurante', 90, 90)], cats, 7)
    expect(s.map((x) => x.nome)).toEqual(['Restaurante', 'Mercado'])
  })

  it('agrupa a cauda em "Outros" (cinza)', () => {
    const many = Array.from({ length: 9 }, (_, i) => share(100 + i, `C${i}`, 100 - i, 11))
    const s = buildSlices(many, [], 7, 6)
    expect(s).toHaveLength(7)
    expect(s[6]).toMatchObject({ key: 'outros', nome: 'Outros (3)', colorSlot: null, total: 94 + 93 + 92 })
  })

  it('não cria "Outros" para uma única categoria sobrando', () => {
    const seven = Array.from({ length: 7 }, (_, i) => share(100 + i, `C${i}`, 10, 1))
    expect(buildSlices(seven, [], 7, 6)).toHaveLength(7)
  })
})
