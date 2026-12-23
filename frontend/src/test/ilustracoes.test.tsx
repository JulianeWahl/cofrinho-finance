// @vitest-environment jsdom
/** Ilustrações 3D das categorias: ligadas pelo ícone, só onde pedidas (listas densas ficam no traço). */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { CategoryTile } from '../components/CategoryTile'
import { ilustracaoDoIcone } from '../components/ilustracoesCategoria'

afterEach(cleanup)

describe('ilustrações das categorias', () => {
  it('as 17 categorias padrão têm ilustração, ligada pelo ícone', () => {
    const padrao = ['talheres', 'carrinho', 'prato', 'tv', 'casa', 'chave', 'lampada', 'sacola', 'livros', 'cinema', 'caixa', 'remedio', 'carro', 'notebook', 'grafico', 'dinheiro', 'maleta']
    for (const icone of padrao) expect(ilustracaoDoIcone(icone), icone).not.toBeNull()
  })

  it('Moradia (chave) é a casinha, Casa é o sofá, e presente e dinheiro usam a mesma caixa', () => {
    expect(ilustracaoDoIcone('chave')?.p).not.toBe(ilustracaoDoIcone('casa')?.p)
    expect(ilustracaoDoIcone('presente')?.p).toBe(ilustracaoDoIcone('dinheiro')?.p)
    expect(ilustracaoDoIcone('presente')?.g).toBeTruthy()
  })

  it('ícone sem ilustração continua de traço', () => {
    expect(ilustracaoDoIcone('cafe')).toBeNull()
    const { container } = render(<CategoryTile icone="cafe" ilustrada />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('svg')).not.toBeNull()
  })

  it('só mostra o 3D onde é pedido; é decorativo', () => {
    const { container, rerender } = render(<CategoryTile icone="carro" />)
    expect(container.querySelector('img')).toBeNull()
    rerender(<CategoryTile icone="carro" ilustrada />)
    const img = container.querySelector('img')!
    expect(img.getAttribute('alt')).toBe('')
    expect(img.getAttribute('srcset')).toMatch(/96w.*192w/)
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true')
  })
})
