import { describe, expect, it } from 'vitest'

import { resolveRedirect } from './router'

describe('rotas antigas → novas', () => {
  it('leva os endereços antigos para o Panorama, mantendo os parâmetros', () => {
    expect(resolveRedirect('')).toBe('/panorama')
    expect(resolveRedirect('/')).toBe('/panorama')
    expect(resolveRedirect('/transacoes?cat=3&mes=2026-12')).toBe('/panorama/extrato?cat=3&mes=2026-12')
    expect(resolveRedirect('/cartoes')).toBe('/panorama/cartoes')
    expect(resolveRedirect('/parcelas')).toBe('/panorama/parcelas')
    expect(resolveRedirect('/assinaturas')).toBe('/panorama/assinaturas')
    expect(resolveRedirect('/categorias')).toBe('/panorama/categorias')
  })

  it('seções que saíram das configurações viram telas', () => {
    expect(resolveRedirect('/config?secao=telegram')).toBe('/bot')
    expect(resolveRedirect('/config?secao=categorias')).toBe('/panorama/categorias')
    expect(resolveRedirect('/importar')).toBe('/config?secao=importar')
  })

  it('rotas válidas não redirecionam; desconhecidas vão para o Panorama', () => {
    expect(resolveRedirect('/panorama/extrato?cat=1')).toBeNull()
    expect(resolveRedirect('/config?secao=contas&nova=1')).toBeNull()
    expect(resolveRedirect('/bot')).toBeNull()
    expect(resolveRedirect('/nao-existe')).toBe('/panorama')
  })
})
