// @vitest-environment jsdom
/**
 * O gatinho 3D nos lugares grandes (srcset para cada tela) e as telas
 * "Página não encontrada" e "Algo deu errado".
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { EmptyState } from '../components/ui'
import { Mascote } from '../components/Mascote'
import { ErroDaPagina, PaginaNaoEncontrada } from '../pages/Avisos'
import { polyfillDom } from './dom'

async function semViolacoes() {
  const r = await axe.run(document.body, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
  })
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')}`)).toEqual([])
}

beforeEach(() => polyfillDom())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Mascote', () => {
  it('oferece 4 tamanhos e diz ao navegador a largura exibida', () => {
    const { container } = render(<Mascote tamanho={112} className="size-28" />)
    const img = container.querySelector('img')!
    expect(img.getAttribute('srcset')?.match(/\d+w/g)).toEqual(['128w', '256w', '384w', '512w'])
    expect(img.getAttribute('sizes')).toBe('112px')
    expect(img.getAttribute('width')).toBe('112')
    // decoração: leitor de tela ignora
    expect(img.getAttribute('alt')).toBe('')
    expect(img.getAttribute('loading')).toBe('lazy')
  })

  it('no login carrega logo, sem esperar', () => {
    const { container } = render(<Mascote tamanho={112} prioridade />)
    expect(container.querySelector('img')!.getAttribute('loading')).toBe('eager')
  })

  it('estado vazio sem cena usa o gatinho 3D', () => {
    const { container } = render(<EmptyState title="Nada por aqui" />)
    expect(container.querySelector('img[srcset]')).not.toBeNull()
  })
})

describe('telas de aviso', () => {
  it('"Página não encontrada" leva de volta ao Panorama', async () => {
    render(<main><PaginaNaoEncontrada /></main>)
    expect(screen.getByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar ao Panorama' }).getAttribute('href')).toBe('#/panorama')
    await semViolacoes()
  })

  it('erro numa tela mostra "Algo deu errado" em vez de quebrar o app', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const reload = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, reload })
    function Quebrada(): never {
      throw new Error('falhou')
    }
    render(
      <main>
        <ErroDaPagina>
          <Quebrada />
        </ErroDaPagina>
      </main>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Algo deu errado' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Recarregar' }))
    expect(reload).toHaveBeenCalled()
    await semViolacoes()
  })
})
