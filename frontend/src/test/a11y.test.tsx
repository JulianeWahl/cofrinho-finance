// @vitest-environment jsdom
/**
 * Acessibilidade das peças: axe-core (WCAG 2.2 A/AA) em cada componente montado,
 * mais os comportamentos de teclado que o axe não vê. Contraste de cor fica de fora
 * aqui (jsdom não desenha); ele é medido nos tokens e nas telas de verdade.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { Transaction } from '../api/types'
import { IconPicker, TileColorPicker } from '../components/forms'
import { IconPlus, IconTrash } from '../components/icons'
import { TransactionRow } from '../components/transactions/TransactionRow'
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  IconButton,
  Money,
  Popover,
  Progress,
  Segmented,
  Stat,
  Tabs,
  TextInput,
  ToastProvider,
  useToast,
} from '../components/ui'
import { PatrimonioPreview } from '../pages/previa/PatrimonioPreview'
import { PotesPreview } from '../pages/previa/PotesPreview'
import { polyfillDom } from './dom'

async function semViolacoes(alvo: Element = document.body) {
  const r = await axe.run(alvo, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } },
  })
  const resumo = r.violations.map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)
  expect(resumo).toEqual([])
}

function montar(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <main>{ui}</main>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

const T: Transaction = {
  id: 1,
  accountId: 1,
  accountNome: 'Nubank',
  moeda: 'BRL',
  categoryId: 2,
  categoryNome: 'Mercado',
  categoryIcone: '🛒',
  tipo: 'DESPESA',
  valor: 42.5,
  descricao: 'Feira',
  data: '2026-12-10',
  criadoEm: '2026-12-10T10:00:00',
  oculta: false,
  transferId: null,
  installmentPlanId: null,
  parcelaNumero: 2,
  totalParcelas: 3,
  origem: 'TELEGRAM',
}

beforeEach(() => {
  polyfillDom()
  localStorage.clear()
})
afterEach(cleanup)

describe('axe nas peças do app', () => {
  it('o axe daqui pega defeito de verdade (botão sem nome, imagem sem texto)', async () => {
    const { container } = render(
      <div>
        <button type="button">
          <IconTrash />
        </button>
        <img src="x.png" />
      </div>,
    )
    const r = await axe.run(container, { runOnly: { type: 'tag', values: ['wcag2a'] } })
    expect(r.violations.map((v) => v.id).sort()).toEqual(['button-name', 'image-alt'])
  })

  it('botões, selos, cartão, números e progresso', async () => {
    montar(
      <Card title="Resumo">
        <Button variant="primary" icon={IconPlus}>
          Novo
        </Button>
        <Button loading>Salvando</Button>
        <IconButton icon={IconTrash} label="Apagar Netflix" variant="danger-quiet" />
        <Badge tone="info">Parcela 2/3</Badge>
        <Stat label="Saiu" value={<Money value={-10} currency="BRL" sign="always" />} hint="no mês" progress={40} progressLabel="40% do orçamento" />
        <Progress value={72} label="Limite usado" />
      </Card>,
    )
    await semViolacoes()
  })

  it('campos, segmentos e seletores de ícone e cor', async () => {
    function Form() {
      const [v, setV] = useState<'a' | 'b'>('a')
      const [e, setE] = useState('carrinho')
      return (
        <form>
          <Field label="Descrição"><TextInput /></Field>
          <Segmented label="Tipo" value={v} onChange={setV} options={[{ value: 'a', label: 'Saídas' }, { value: 'b', label: 'Entradas' }]} />
          <IconPicker value={e} cor={null} onChange={setE} />
          <TileColorPicker icone={e} value="laranja" onChange={() => {}} />
        </form>
      )
    }
    montar(<Form />)
    await semViolacoes()
  })

  it('abas, linha do extrato e estados de erro e vazio', async () => {
    montar(
      <>
        <Tabs
          label="Panorama"
          panelId="painel"
          active="extrato"
          items={[
            { id: 'visao', label: 'Visão geral', href: '#/panorama' },
            { id: 'extrato', label: 'Extrato', href: '#/panorama/extrato' },
          ]}
        />
        <div role="tabpanel" id="painel" aria-label="Extrato">
          <ul>
            <TransactionRow t={T} exibir={(value, currency) => ({ value, currency })} onToggleOculta={() => {}} busy={false} />
          </ul>
          <ErrorState error={new Error('Falhou')} onRetry={() => {}} />
          <EmptyState title="Nada por aqui" action={<Button>Importar</Button>}>
            Nenhuma transação.
          </EmptyState>
        </div>
      </>,
    )
    await semViolacoes()
  })

  it('diálogo aberto', async () => {
    montar(
      <Dialog open title="Nova assinatura" onClose={() => {}}>
        <Field label="Serviço"><TextInput /></Field>
      </Dialog>,
    )
    await semViolacoes()
  })
})

describe('teclado', () => {
  it('Segmented: setas escolhem e levam o foco, só o escolhido entra no Tab', () => {
    function S() {
      const [v, setV] = useState<'m' | 't' | 'x'>('m')
      return (
        <Segmented
          label="Período"
          value={v}
          onChange={setV}
          options={[
            { value: 'm', label: 'Por mês' },
            { value: 't', label: 'Tudo' },
            { value: 'x', label: 'Ano' },
          ]}
        />
      )
    }
    render(<S />)
    const radios = () => screen.getAllByRole('radio')
    expect(radios().map((r) => r.tabIndex)).toEqual([0, -1, -1])
    act(() => radios()[0].focus())
    fireEvent.keyDown(radios()[0], { key: 'ArrowRight' })
    expect(radios()[1].getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(radios()[1])
    fireEvent.keyDown(radios()[1], { key: 'ArrowLeft' })
    fireEvent.keyDown(radios()[0], { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(radios()[2])
    fireEvent.keyDown(radios()[2], { key: 'Home' })
    expect(radios().map((r) => r.tabIndex)).toEqual([0, -1, -1])
  })

  it('Popover: aria-controls só aberto, foco no painel, Esc fecha e devolve o foco', async () => {
    function P() {
      const [aberto, setAberto] = useState(false)
      return (
        <Popover
          open={aberto}
          onOpenChange={setAberto}
          title="Suas contas"
          trigger={(props) => (
            <button type="button" {...props}>
              Contas
            </button>
          )}
        >
          <p>Nubank</p>
        </Popover>
      )
    }
    montar(<P />)
    const botao = screen.getByRole('button', { name: 'Contas' })
    expect(botao.getAttribute('aria-expanded')).toBe('false')
    expect(botao.hasAttribute('aria-controls')).toBe(false)

    act(() => {
      botao.focus()
      fireEvent.click(botao)
    })
    const painel = screen.getByRole('dialog', { name: 'Suas contas' })
    expect(botao.getAttribute('aria-controls')).toBe(painel.id)
    expect(painel.contains(document.activeElement)).toBe(true)
    await semViolacoes()

    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' })
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(botao)
  })

  it('toast entra numa região aria-live que já existia (erro interrompe, o resto espera)', () => {
    function Avisar() {
      const toast = useToast()
      return (
        <>
          <Button onClick={() => toast({ title: 'Salvo' })}>ok</Button>
          <Button onClick={() => toast({ title: 'Não deu', tone: 'error' })}>erro</Button>
        </>
      )
    }
    montar(<Avisar />)
    const educada = document.querySelector('[aria-live="polite"]')!
    const urgente = document.querySelector('[aria-live="assertive"]')!
    expect(educada.textContent).toBe('')
    act(() => fireEvent.click(screen.getByRole('button', { name: 'ok' })))
    expect(educada.textContent).toContain('Salvo')
    act(() => fireEvent.click(screen.getByRole('button', { name: 'erro' })))
    expect(urgente.textContent).toContain('Não deu')
    expect(educada.textContent).not.toContain('Não deu')
  })

  it('prévias de Patrimônio e Potes: selo primeiro, barras com nome e sem violações', async () => {
    for (const Tela of [PatrimonioPreview, PotesPreview]) {
      const { unmount } = montar(<Tela />)
      const selo = screen.getByText('Prévia: dados de exemplo')
      const titulo = screen.getByRole('heading', { level: 1 })
      // o selo vem logo depois do título, antes de qualquer número
      expect(titulo.compareDocumentPosition(selo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      for (const barra of screen.getAllByRole('progressbar')) expect(barra.getAttribute('aria-label')).toBeTruthy()
      await semViolacoes()
      unmount()
    }
  })
})
