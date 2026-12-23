import { describe, expect, it } from 'vitest'

import { rotaDoAviso } from './ListaDeAvisos'

describe('seta dos avisos "o cofrinho notou"', () => {
  it('leva cada assunto para a tela dele', () => {
    expect(rotaDoAviso('ASSINATURAS')).toBe('/panorama/assinaturas')
    expect(rotaDoAviso('ASSINATURA_HOJE')).toBe('/panorama/assinaturas')
    expect(rotaDoAviso('FATURA_VENCENDO')).toBe('/panorama/cartoes')
    expect(rotaDoAviso('LIMITE_ALTO')).toBe('/panorama/cartoes')
    expect(rotaDoAviso('PARCELAS_TERMINANDO')).toBe('/panorama/parcelas')
    expect(rotaDoAviso('CATEGORIA_EM_ALTA')).toBe('/panorama/categorias')
    expect(rotaDoAviso('RITMO_ACIMA')).toBe('/panorama/extrato')
  })

  it('"tudo tranquilo" não tem para onde ir (sem seta)', () => {
    expect(rotaDoAviso('TUDO_TRANQUILO')).toBeUndefined()
  })
})
