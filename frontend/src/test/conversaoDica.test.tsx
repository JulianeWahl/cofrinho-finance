// @vitest-environment jsdom
/** Extrato, Parcelas e Assinaturas: sem o aviso "Tudo em…" na tela; a cotação fica num ⓘ. */
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ConversaoDica } from '../pages/common'
import { renderWithProviders } from './dom'

vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: vi.fn(async (path: string) =>
    path === '/cotacoes' ? { fonte: 'PTAX', data: '2026-12-17', reaisPor: { BRL: 1, EUR: 6, USD: 5 } } : [],
  ),
}))

afterEach(cleanup)

const paginas = import.meta.glob<string>('../pages/*.tsx', { query: '?raw', import: 'default', eager: true })

describe('ConversaoDica', () => {
  it('com a conversão ligada: só um ⓘ, com a cotação na descrição', async () => {
    renderWithProviders(<ConversaoDica moedas={['BRL', 'EUR']} para="BRL" />)
    const botao = screen.getByRole('button', { name: 'Como os valores são convertidos' })
    const dica = document.getElementById(botao.getAttribute('aria-describedby')!)!
    await waitFor(() => expect(dica.textContent).toMatch(/Tudo em BRL, com EUR convertido pela/))
  })

  it('sem conversão ou com uma moeda só: nada', () => {
    const { container } = renderWithProviders(
      <>
        <ConversaoDica moedas={['BRL', 'EUR']} para={null} />
        <ConversaoDica moedas={['BRL']} para="BRL" />
      </>,
    )
    expect(container.textContent).toBe('')
  })

  it('as três telas não montam mais o aviso fixo', () => {
    for (const tela of ['Transactions', 'InstallmentsPage', 'SubscriptionsPage', 'Overview']) {
      const fonte = paginas[`../pages/${tela}.tsx`]
      expect(fonte).toBeTruthy()
      expect(fonte).not.toMatch(/ConvertedNote/)
    }
  })
})
