import { useState } from 'react'

import { api } from '../api/client'
import { useApiMutation, useOpenFinance } from '../api/hooks'
import type { Account, ConexaoBancaria, ContaBanco, Sincronizacao } from '../api/types'
import { useScope } from '../app/scope'
import { ConfirmDialog } from '../components/forms'
import { Badge, Button, Card, EmptyState, ErrorMessage, inputClass, Spinner } from '../components/ui'
import { formatMoney } from '../lib/money'

/** Versão do widget indicada na documentação da Pluggy. */
const PLUGGY_CONNECT_URL = 'https://cdn.pluggy.ai/pluggy-connect/v2.3.1/pluggy-connect.js'

interface PluggyConnectOptions {
  connectToken: string
  includeSandbox?: boolean
  updateItem?: string
  onSuccess?: (data: { item: { id: string } }) => void
  onError?: (error: { message: string }) => void
  onClose?: () => void
}

declare global {
  interface Window {
    PluggyConnect?: new (options: PluggyConnectOptions) => { init: () => void }
  }
}

let carregando: Promise<void> | null = null

/** Carrega o script do widget só quando alguém clica em "Conectar banco". */
function carregarWidget(): Promise<void> {
  if (window.PluggyConnect) return Promise.resolve()
  carregando ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = PLUGGY_CONNECT_URL
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      carregando = null
      reject(new Error('Não consegui carregar o widget da Pluggy. Verifique a conexão e tente de novo.'))
    }
    document.head.appendChild(s)
  })
  return carregando
}

const STATUS: Record<string, { label: string; tone: 'positive' | 'warning' | 'negative' | 'info' | 'neutral' }> = {
  UPDATED: { label: 'Em dia', tone: 'positive' },
  UPDATING: { label: 'Atualizando', tone: 'info' },
  LOGIN_ERROR: { label: 'Login recusado', tone: 'negative' },
  WAITING_USER_INPUT: { label: 'Esperando confirmação', tone: 'warning' },
  OUTDATED: { label: 'Desatualizada', tone: 'warning' },
}

export function OpenFinancePanel() {
  const status = useOpenFinance()
  const registrar = useApiMutation<{ itemId: string }, ConexaoBancaria>('POST', () => '/open-finance/conexoes')
  const [abrindo, setAbrindo] = useState(false)
  const [erro, setErro] = useState<unknown>(null)

  if (status.error) return <ErrorMessage error={status.error} />
  if (status.isPending) return <Spinner />
  const s = status.data

  if (!s.configurado) {
    return (
      <Card>
        <EmptyState title="Conexão com bancos ainda não ativada">
          <div className="space-y-3 text-left">
            <p>
              O cofrinho usa a <strong>Pluggy</strong> (Open Finance) para buscar os lançamentos direto do banco. Você faz login
              no banco dentro da janela da Pluggy: <strong>o cofrinho nunca vê a sua senha</strong>.
            </p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                Crie uma conta grátis em{' '}
                <a className="font-semibold text-brand-strong underline" href="https://dashboard.pluggy.ai" target="_blank" rel="noreferrer">
                  dashboard.pluggy.ai
                </a>{' '}
                e uma aplicação.
              </li>
              <li>
                Copie o <code>Client ID</code> e o <code>Client Secret</code> para o arquivo <code>.env</code> do servidor, em{' '}
                <code>PLUGGY_CLIENT_ID</code> e <code>PLUGGY_CLIENT_SECRET</code>.
              </li>
              <li>Reinicie o backend e volte aqui.</li>
            </ol>
            <p>Enquanto isso, dá para importar o extrato em arquivo OFX na outra aba.</p>
          </div>
        </EmptyState>
      </Card>
    )
  }

  const abrir = async (conexao?: ConexaoBancaria) => {
    setErro(null)
    setAbrindo(true)
    try {
      const [{ accessToken }] = await Promise.all([
        api<{ accessToken: string }>('/open-finance/connect-token', {
          method: 'POST',
          body: conexao ? { conexaoId: conexao.id } : {},
        }),
        carregarWidget(),
      ])
      const Widget = window.PluggyConnect
      if (!Widget) throw new Error('O widget da Pluggy não carregou.')
      new Widget({
        connectToken: accessToken,
        includeSandbox: s.includeSandbox,
        updateItem: conexao?.itemId,
        onSuccess: ({ item }) => registrar.mutate({ itemId: item.id }),
        onError: (e) => setErro(new Error(e.message || 'A conexão com o banco falhou.')),
        onClose: () => setAbrindo(false),
      }).init()
    } catch (e) {
      setErro(e)
      setAbrindo(false)
    }
  }

  return (
    <>
      <Card
        title="Conectar banco"
        subtitle="Os lançamentos chegam sozinhos, com categoria sugerida e sem duplicar o que você já lançou pelo bot."
        action={
          <Button variant="primary" onClick={() => abrir()} disabled={abrindo || registrar.isPending}>
            {registrar.isPending ? 'Salvando conexão…' : abrindo ? 'Abrindo…' : '+ Conectar banco'}
          </Button>
        }
      >
        <ul className="grid gap-2 text-xs text-muted sm:grid-cols-3">
          <li>🔒 Login feito na janela da Pluggy; o cofrinho não vê nem guarda a sua senha.</li>
          <li>🔗 Depois, escolha qual conta do cofrinho recebe cada conta ou cartão do banco.</li>
          <li>🧹 Desconectar apaga o acesso na Pluggy; o que já foi importado fica.</li>
        </ul>
        {s.includeSandbox && (
          <p className="mt-3 rounded-xl bg-info-soft px-3 py-2 text-xs text-info">
            Modo de teste ligado: escolha <strong>Pluggy Bank</strong> e entre com usuário <code>user-ok</code> e senha{' '}
            <code>password-ok</code>.
          </p>
        )}
        {erro || registrar.error ? <div className="mt-3"><ErrorMessage error={erro ?? registrar.error} /></div> : null}
      </Card>

      {s.conexoes.map((c) => (
        <ConexaoCard key={c.id} conexao={c} onReconectar={() => abrir(c)} />
      ))}
    </>
  )
}

function ConexaoCard({ conexao: c, onReconectar }: { conexao: ConexaoBancaria; onReconectar: () => void }) {
  const { accounts } = useScope()
  const sincronizar = useApiMutation<{ id: number }, Sincronizacao>('POST', (b) => `/open-finance/conexoes/${b.id}/sincronizar`)
  const excluir = useApiMutation<{ id: number }>('DELETE', (b) => `/open-finance/conexoes/${b.id}`)
  const ligar = useApiMutation<{ id: number; accountId: number | null }, ConexaoBancaria>('PUT', (b) => `/open-finance/contas/${b.id}`)
  const [apagar, setApagar] = useState(false)
  const st = STATUS[c.status] ?? { label: c.status, tone: 'neutral' as const }
  const precisaLogin = c.status === 'LOGIN_ERROR' || c.status === 'WAITING_USER_INPUT'
  const ligadas = c.contas.filter((a) => a.accountId !== null).length

  return (
    <Card
      title={
        <span className="flex flex-wrap items-center gap-2">
          🏦 {c.banco} <Badge tone={st.tone}>{st.label}</Badge>
        </span>
      }
      subtitle={
        c.ultimaSync
          ? `Última sincronização: ${new Date(c.ultimaSync).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`
          : 'Ainda não sincronizada'
      }
      action={
        <div className="flex flex-wrap gap-2">
          {precisaLogin && <Button onClick={onReconectar}>Reconectar</Button>}
          <Button
            variant="primary"
            disabled={sincronizar.isPending || ligadas === 0}
            title={ligadas === 0 ? 'Ligue pelo menos uma conta abaixo' : undefined}
            onClick={() => sincronizar.mutate({ id: c.id })}
          >
            {sincronizar.isPending ? 'Sincronizando…' : 'Sincronizar agora'}
          </Button>
          <Button variant="ghost" onClick={() => setApagar(true)}>
            Desconectar
          </Button>
        </div>
      }
    >
      {c.erro && <p className="mb-3 text-sm text-negative">⚠ {c.erro}</p>}
      {sincronizar.data && <SyncResult r={sincronizar.data} />}
      {sincronizar.error || ligar.error ? <ErrorMessage error={sincronizar.error ?? ligar.error} /> : null}

      <ul className="-mx-5 divide-y divide-line sm:-mx-6">
        {c.contas.map((conta) => (
          <ContaRow
            key={conta.id}
            conta={conta}
            accounts={accounts}
            busy={ligar.isPending}
            onLigar={(accountId) => ligar.mutate({ id: conta.id, accountId })}
          />
        ))}
      </ul>

      <ConfirmDialog
        open={apagar}
        title={`Desconectar ${c.banco}?`}
        confirmLabel="Desconectar"
        pending={excluir.isPending}
        error={excluir.error}
        onClose={() => {
          setApagar(false)
          excluir.reset()
        }}
        onConfirm={() => excluir.mutate({ id: c.id }, { onSuccess: () => setApagar(false) })}
      >
        O acesso ao banco é apagado na Pluggy e os lançamentos novos param de chegar. O que já foi importado continua no
        cofrinho.
      </ConfirmDialog>
    </Card>
  )
}

function ContaRow({
  conta,
  accounts,
  busy,
  onLigar,
}: {
  conta: ContaBanco
  accounts: Account[]
  busy: boolean
  onLigar: (accountId: number | null) => void
}) {
  const cartao = conta.tipo === 'CREDIT'
  // só o que combina: cartão com cartão, conta com conta, mesma moeda
  const opcoes = accounts.filter(
    (a) => (a.tipo === 'CARTAO') === cartao && (!conta.moeda || a.moeda === conta.moeda),
  )
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 sm:px-6">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-lg" aria-hidden>
        {cartao ? '💳' : '🏦'}
      </span>
      <div className="min-w-0 flex-1 basis-40">
        <p className="truncate text-sm font-semibold">{conta.nome}</p>
        <p className="truncate text-xs text-muted">
          {cartao ? 'Cartão' : 'Conta'}
          {conta.numero ? ` · ${conta.numero}` : ''}
          {conta.saldo !== null && conta.moeda ? ` · saldo no banco ${formatMoney(conta.saldo, conta.moeda)}` : ''}
        </p>
      </div>
      <label className="flex w-full items-center gap-2 text-xs font-semibold text-muted sm:w-auto">
        <span className="shrink-0">Enviar para</span>
        <select
          value={conta.accountId ?? ''}
          disabled={busy}
          onChange={(e) => onLigar(e.target.value === '' ? null : Number(e.target.value))}
          className={`${inputClass} min-w-0 flex-1 sm:w-52 sm:flex-none`}
        >
          <option value="">Não importar</option>
          {opcoes.map((a) => (
            <option key={a.id} value={a.id}>
              {cartao ? '💳 ' : ''}
              {a.nome} · {a.moeda}
            </option>
          ))}
        </select>
      </label>
    </li>
  )
}

function SyncResult({ r }: { r: Sincronizacao }) {
  return (
    <div role="status" className="mb-3 space-y-1 rounded-xl bg-positive-soft px-3 py-2 text-sm text-positive">
      <p className="font-semibold">
        {r.importadas === 0 ? 'Tudo em dia: nada novo.' : `${r.importadas} lançamentos novos importados.`}
      </p>
      {r.contas.map((c) => (
        <p key={c.nome} className="text-xs">
          {c.nome} → {c.accountNome}: {c.importadas} novos
          {c.parecidas > 0 && `, ${c.parecidas} pulados por já estarem lançados à mão`}
        </p>
      ))}
      {r.avisos.map((a) => (
        <p key={a} className="text-xs text-warning">
          ⚠ {a}
        </p>
      ))}
    </div>
  )
}
