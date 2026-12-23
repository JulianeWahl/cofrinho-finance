import { describe, expect, it } from 'vitest'

import { posicaoDaRota } from './BottomBar'

describe('barra de baixo do celular', () => {
  it('acende a posição certa em cada rota', () => {
    expect(posicaoDaRota('/panorama')).toBe('panorama')
    expect(posicaoDaRota('/panorama/parcelas')).toBe('panorama')
    expect(posicaoDaRota('/panorama/extrato')).toBe('extrato')
    expect(posicaoDaRota('/panorama/cartoes')).toBe('cartoes')
    expect(posicaoDaRota('/potes')).toBe('mais')
    expect(posicaoDaRota('/config')).toBe('mais')
  })

  it('endereço que não existe não acende nada', () => {
    expect(posicaoDaRota(null)).toBeUndefined()
  })
})
