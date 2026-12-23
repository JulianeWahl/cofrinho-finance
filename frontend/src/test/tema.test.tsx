// @vitest-environment jsdom
/** Botão de tema com o gatinho: interruptor acessível, sem depender do componente do Uiverse. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { ThemeSwitch } from '../components/ThemeSwitch'
import { setTheme } from '../lib/theme'
import { polyfillDom } from './dom'

beforeEach(() => {
  polyfillDom()
  localStorage.clear()
  act(() => setTheme('light'))
})
afterEach(cleanup)

describe('botão de tema', () => {
  it('é um interruptor "Tema escuro" que liga e desliga', () => {
    render(<ThemeSwitch />)
    const botao = screen.getByRole('switch', { name: 'Tema escuro' })
    expect(botao.tagName).toBe('BUTTON') // Espaço e Enter vêm do próprio botão
    expect(botao.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(botao)
    expect(botao.getAttribute('aria-checked')).toBe('true')
    expect(document.documentElement.dataset.theme).toBe('dark')
    fireEvent.click(botao)
    expect(botao.getAttribute('aria-checked')).toBe('false')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('o gatinho é decorativo e tem 2 tamanhos', () => {
    const { container } = render(<ThemeSwitch />)
    const imgs = container.querySelectorAll('img')
    expect(imgs.length).toBeGreaterThan(0)
    for (const img of imgs) {
      expect(img.getAttribute('alt')).toBe('')
      expect(img.getAttribute('srcset')).toMatch(/32w.*64w/)
    }
  })

  it('sem a imagem do gatinho dormindo, o escuro mostra a luinha', () => {
    const { container } = render(<ThemeSwitch />)
    const lua = container.querySelector('svg')
    // com a imagem dormindo há 2 gatinhos e nenhuma lua
    if (container.querySelectorAll('img').length === 2) expect(lua).toBeNull()
    else {
      expect(lua?.getAttribute('class')).toContain('opacity-0')
      fireEvent.click(screen.getByRole('switch'))
      expect(container.querySelector('svg')?.getAttribute('class')).toContain('opacity-100')
    }
  })

  it('passa no axe', async () => {
    render(
      <main>
        <ThemeSwitch />
      </main>,
    )
    const r = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
    expect(r.violations.map((v) => v.id)).toEqual([])
  })
})
