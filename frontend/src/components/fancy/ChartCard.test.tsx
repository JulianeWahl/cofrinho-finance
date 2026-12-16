// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api } from '../../api/client'
import { polyfillDom } from '../../test/dom'
import { fakeMoney } from '../../test/money'
import { ChartCard } from './ChartCard'

let falhar = true

vi.mock('../../api/client', async (original) => ({
  ...(await original<typeof import('../../api/client')>()),
  api: vi.fn(async (path: string) => {
    if (path === '/analytics/heatmap') {
      if (falhar) throw new Error('Não deu para carregar os gastos')
      return { moeda: 'BRL', from: '', to: '', total: 0, mediaDiaria: 0, maiorGasto: null, diasDaSemana: [], dias: [] }
    }
    return null
  }),
}))

// só o QueryClient: o AuthProvider limpa o cache quando não há login (caso do teste)
function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ChartCard params={{ moeda: 'BRL' }} ready money={fakeMoney()} />
    </QueryClientProvider>,
  )
}

describe('ChartCard (ilha escura)', () => {
  beforeEach(() => {
    polyfillDom()
    localStorage.clear()
    falhar = true
    vi.mocked(api).mockClear()
  })
  afterEach(cleanup)

  it('é escuro nos dois temas (data-theme="dark" no próprio card)', async () => {
    falhar = false
    const { container } = montar()
    expect(container.querySelector('.cf-chart')?.getAttribute('data-theme')).toBe('dark')
    await waitFor(() => expect(screen.getByText('sem gastos no período anterior')).toBeTruthy())
  })

  it('erro aparece com "Tentar de novo", que busca de novo e mostra o gráfico', async () => {
    montar()
    const alerta = await screen.findByRole('alert')
    expect(alerta.textContent).toContain('Não deu para carregar os gastos')
    expect(api).toHaveBeenCalledTimes(1)

    falhar = false
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    })
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(api).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('img', { name: /Gasto acumulado/ })).toBeTruthy()
  })
})
