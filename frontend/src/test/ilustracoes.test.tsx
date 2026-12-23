// @vitest-environment jsdom
/** Ilustrações 3D das categorias: todos os ícones têm a sua, ligada pela chave, em todo lugar. */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { CHAVES } from '../components/categoryIcons'
import { CategoryTile } from '../components/CategoryTile'
import { ilustracaoDoIcone, type Especial } from '../components/ilustracoesCategoria'

afterEach(cleanup)

describe('ilustrações das categorias', () => {
  it('cada um dos ícones da grade tem a própria ilustração, nos 3 tamanhos', () => {
    const vistas = new Set<string>()
    for (const k of CHAVES) {
      const i = ilustracaoDoIcone(k)
      expect(i.p && i.m && i.g, k).toBeTruthy()
      vistas.add(i.g)
    }
    // nenhuma emprestada de outra (antes, dinheiro usava a caixa de presente)
    expect(vistas.size).toBe(CHAVES.length)
    expect(CHAVES.length).toBe(41)
  })

  it('os especiais têm ilustração própria', () => {
    const especiais: Especial[] = ['transferencia', 'pagamento-fatura', 'entrada', 'saida']
    const urls = especiais.map((e) => ilustracaoDoIcone(null, e).g)
    expect(new Set(urls).size).toBe(4)
    expect(urls).not.toContain(ilustracaoDoIcone('etiqueta').g)
  })

  it('ícone que não existe mais usa a etiqueta (a de Outros)', () => {
    expect(ilustracaoDoIcone('icone-antigo').g).toBe(ilustracaoDoIcone('etiqueta').g)
    expect(ilustracaoDoIcone(null).g).toBe(ilustracaoDoIcone('etiqueta').g)
  })

  it('sempre a ilustração (sem traço), decorativa, com 48, 96 e 192 px', () => {
    const { container } = render(<CategoryTile icone="cafe" size="sm" />)
    const img = container.querySelector('img')!
    expect(container.querySelector('svg')).toBeNull()
    expect(img.getAttribute('alt')).toBe('')
    expect(img.getAttribute('srcset')).toMatch(/48w.*96w.*192w/)
    expect(img.getAttribute('sizes')).toBe('36px')
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true')
  })
})
