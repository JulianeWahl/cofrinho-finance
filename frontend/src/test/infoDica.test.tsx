// @vitest-environment jsdom
/** O ⓘ do Patrimônio: o texto é a descrição do botão (leitor de tela) e abre por toque e foco. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { InfoDica } from '../components/ui'

afterEach(cleanup)

describe('InfoDica', () => {
  it('liga o texto ao botão, abre ao tocar e fecha com Esc', () => {
    render(<InfoDica rotulo="Como o patrimônio é calculado">Soma das contas, sem os cartões.</InfoDica>)
    const botao = screen.getByRole('button', { name: 'Como o patrimônio é calculado' })
    const dica = screen.getByRole('tooltip', { hidden: true })
    expect(botao.getAttribute('aria-describedby')).toBe(dica.id)
    expect(dica.textContent).toBe('Soma das contas, sem os cartões.')
    fireEvent.click(botao)
    expect(botao.getAttribute('aria-expanded')).toBe('true')
    fireEvent.keyDown(botao, { key: 'Escape' })
    expect(botao.getAttribute('aria-expanded')).toBe('false')
  })
})
