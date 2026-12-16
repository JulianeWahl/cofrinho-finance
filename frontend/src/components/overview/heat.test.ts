import { describe, expect, it } from 'vitest'

import { HEAT_CLASS, heatLevel, moverDia } from './heat'

describe('escala de calor do calendário', () => {
  it('0 sem gasto, 4 no dia mais caro, raiz quadrada no meio', () => {
    expect(heatLevel(0, 100)).toBe(0)
    expect(heatLevel(10, 0)).toBe(0)
    expect(heatLevel(100, 100)).toBe(4)
    expect(heatLevel(4, 100)).toBe(1) // √0,04 = 0,2
    expect(heatLevel(10, 100)).toBe(2) // √0,1 ≈ 0,32
    expect(heatLevel(40, 100)).toBe(3) // √0,4 ≈ 0,63
    expect(heatLevel(60, 100)).toBe(4) // √0,6 ≈ 0,77
  })

  it('cada nível usa os tokens de calor (fundo e texto que contrasta)', () => {
    expect(HEAT_CLASS).toHaveLength(5)
    HEAT_CLASS.forEach((c, i) => {
      expect(c).toBe(`bg-heat-${i} text-on-heat-${i}`)
    })
  })
})

describe('setas no calendário', () => {
  it('anda um dia com ←/→ e uma semana com ↑/↓, sem sair do mês nem passar de hoje', () => {
    expect(moverDia(10, 'ArrowRight', 20)).toBe(11)
    expect(moverDia(10, 'ArrowLeft', 20)).toBe(9)
    expect(moverDia(10, 'ArrowDown', 20)).toBe(17)
    expect(moverDia(10, 'ArrowUp', 20)).toBe(3)
    expect(moverDia(2, 'ArrowUp', 20)).toBe(0)
    expect(moverDia(18, 'ArrowDown', 20)).toBe(20)
    expect(moverDia(5, 'Home', 20)).toBe(0)
    expect(moverDia(5, 'End', 20)).toBe(20)
    expect(moverDia(5, 'a', 20)).toBeNull()
  })
})
