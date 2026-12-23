// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { Switch } from './Switch'

function Exemplo() {
  const [ligado, setLigado] = useState(false)
  return (
    <main>
      <label htmlFor="s">Converter tudo para uma moeda</label>
      <p id="ajuda">Desligada: uma moeda por vez.</p>
      <Switch id="s" aria-describedby="ajuda" checked={ligado} onCheckedChange={setLigado} />
    </main>
  )
}

afterEach(cleanup)

describe('Switch', () => {
  it('é um interruptor para o leitor de tela, com nome e descrição, e liga no clique', async () => {
    render(<Exemplo />)
    const s = screen.getByRole('switch', { name: 'Converter tudo para uma moeda' })
    expect(s.getAttribute('aria-describedby')).toBe('ajuda')
    expect((s as HTMLInputElement).checked).toBe(false)
    fireEvent.click(s)
    expect((s as HTMLInputElement).checked).toBe(true)
    // clicar no rótulo também troca
    fireEvent.click(screen.getByText('Converter tudo para uma moeda'))
    expect((s as HTMLInputElement).checked).toBe(false)
    const r = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
    expect(r.violations.map((v) => v.id)).toEqual([])
  })
})
