import { describe, expect, it } from 'vitest'

import { EUR_EM_BRL, INVESTIMENTOS, CONTAS, PATRIMONIO, POTES, evolucao, mesesAte, planoDoPote, rendimento } from './anaDemo'

describe('prévia: dados de exemplo da Ana Demo', () => {
  it('o total do patrimônio é a soma das partes, com o euro convertido', () => {
    const partes = [...INVESTIMENTOS, ...CONTAS].reduce((s, x) => s + (x.moeda === 'EUR' ? x.valor * EUR_EM_BRL : x.valor), 0)
    expect(PATRIMONIO.totalBrl).toBeCloseTo(partes, 2)
    expect(PATRIMONIO.brl + PATRIMONIO.eurEmBrl).toBeCloseTo(PATRIMONIO.totalBrl, 2)
  })

  it('a evolução termina no patrimônio de hoje, mês a mês', () => {
    const e = evolucao('2026-12')
    expect(e).toHaveLength(12)
    expect(e[0].mes).toBe('2026-01')
    expect(e.at(-1)).toEqual({ mes: '2026-12', valor: PATRIMONIO.totalBrl })
    expect(rendimento('2026-12').at(-1)?.mes).toBe('2026-12')
  })

  it('meses até o prazo e quanto guardar por mês', () => {
    expect(mesesAte('2027-12', '2026-12')).toBe(12)
    expect(mesesAte('2026-12', '2026-12')).toBe(0)
    const [reserva, viagem, notebook] = POTES
    expect(planoDoPote(reserva, '2026-12')).toEqual({ tipo: 'guardar', porMes: 1000, meses: 12, falta: 12000 })
    // arredonda para cima no centavo: guardando isso todo mês, chega na meta
    expect(planoDoPote(viagem, '2026-12')).toEqual({ tipo: 'guardar', porMes: 257.15, meses: 7, falta: 1800 })
    expect(planoDoPote(notebook, '2026-12')).toEqual({ tipo: 'guardar', porMes: 600, meses: 4, falta: 2400 })
    expect(planoDoPote(notebook, '2027-05')).toEqual({ tipo: 'atrasado', falta: 2400 })
    expect(planoDoPote({ ...notebook, guardado: 6500 }, '2026-12')).toEqual({ tipo: 'completo' })
  })
})
