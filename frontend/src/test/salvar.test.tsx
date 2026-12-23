// @vitest-environment jsdom
/**
 * Etapa 17: toda edição de configuração grava no backend, a tela muda na hora
 * (as queries são recarregadas) e aparece o aviso "Salvo". "Recarregar a página"
 * aqui é montar tudo de novo com um cache vazio: o valor tem que vir do "banco".
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useMe } from '../api/hooks'
import type { Category, CategoryTreeNode, Owner } from '../api/types'
import { tokenStore } from '../api/client'
import { AuthProvider } from '../auth/AuthContext'
import { ToastProvider } from '../components/ui'
import { CategoriesPage } from '../pages/CategoriesPage'
import { ConfigPage } from '../pages/ConfigPage'
import { polyfillDom } from './dom'

/** O "banco" do teste: o que o backend guardou. */
let banco: { owner: Owner; categorias: CategoryTreeNode[] }

vi.mock('../api/client', async (original) => ({
  ...(await original<typeof import('../api/client')>()),
  api: vi.fn(async (path: string, opts?: { method?: string; body?: unknown }) => {
    const metodo = opts?.method ?? 'GET'
    const corpo = (opts?.body ?? {}) as Record<string, string>
    if (path === '/auth/me' && metodo === 'PATCH') banco.owner = { ...banco.owner, nome: corpo.nome }
    if (path === '/auth/me') return structuredClone(banco.owner)
    if (path === '/categories/tree') return structuredClone(banco.categorias)
    const cat = path.match(/^\/categories\/(\d+)$/)
    if (cat && metodo === 'PATCH') {
      const sub = banco.categorias.flatMap((g) => g.subcategorias).find((c) => c.id === Number(cat[1]))!
      Object.assign(sub, { nome: corpo.nome, icone: corpo.icone, cor: corpo.cor || null })
      return structuredClone(sub)
    }
    return []
  }),
}))

/** Mostra o nome como o menu e a saudação mostram (useMe). */
function NomeNoMenu() {
  const me = useMe(true)
  return <p data-testid="menu">{me.data?.nome}</p>
}

function abrir(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

/** "F5": desmonta tudo e monta de novo, sem nada em cache. */
function recarregar(ui: React.ReactNode) {
  cleanup()
  return abrir(ui)
}

const MERCADO: Category = { id: 11, nome: 'Mercado', tipo: 'DESPESA', parentId: 1, icone: 'carrinho', cor: null }

beforeEach(() => {
  polyfillDom()
  tokenStore.set('token-de-teste')
  window.location.hash = '#/config?secao=perfil'
  banco = {
    owner: { id: 1, nome: 'Ana Demo', email: 'demo@cofrinho.local', admin: false, temSenha: true, google: false, tourVisto: true },
    categorias: [{ id: 1, nome: 'Alimentação', tipo: 'DESPESA', icone: 'garfo', cor: null, subcategorias: [{ ...MERCADO }] }],
  }
})
afterEach(cleanup)

describe('salvar configurações', () => {
  it('perfil: grava, muda o nome na tela na hora, avisa "Salvo" e continua depois de recarregar', async () => {
    const tela = (
      <>
        <NomeNoMenu />
        <ConfigPage />
      </>
    )
    abrir(tela)
    const campo = await screen.findByDisplayValue('Ana Demo')
    fireEvent.change(campo, { target: { value: 'Juliane' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Salvo')).toBeTruthy()
    expect(screen.getByText('O cofrinho agora te chama de Juliane.')).toBeTruthy()
    await waitFor(() => expect(screen.getByTestId('menu').textContent).toBe('Juliane'))
    // o campo mostra o nome gravado, não volta para o antigo
    expect((screen.getByLabelText('Nome') as HTMLInputElement).value).toBe('Juliane')
    expect(banco.owner.nome).toBe('Juliane')

    recarregar(tela)
    await waitFor(() => expect(screen.getByTestId('menu').textContent).toBe('Juliane'))
    expect(await screen.findByDisplayValue('Juliane')).toBeTruthy()
  })

  it('categoria: grava, a lista muda na hora, avisa "Salvo" e continua depois de recarregar', async () => {
    abrir(<CategoriesPage />)
    fireEvent.click(await screen.findByTitle('Editar Mercado'))
    const dialogo = await screen.findByRole('dialog')
    fireEvent.change(within(dialogo).getByLabelText('Nome'), { target: { value: 'Supermercado' } })
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Salvo')).toBeTruthy()
    expect(screen.getByText('Categoria Supermercado atualizada.')).toBeTruthy()
    expect(await screen.findByTitle('Editar Supermercado')).toBeTruthy()
    expect(screen.queryByTitle('Editar Mercado')).toBeNull()

    recarregar(<CategoriesPage />)
    expect(await screen.findByTitle('Editar Supermercado')).toBeTruthy()
  })
})
