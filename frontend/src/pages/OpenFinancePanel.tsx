import { useState } from 'react'

import { useApiMutation, useOpenFinance, useSyncConnection } from '../api/hooks'
import type { Account, ConexaoBancaria, ContaBanco, Sincronizacao } from '../api/types'
import { useConnectAccount } from '../app/connect/ConnectAccount'
import { useScope } from '../app/scope'
import { ConfirmDialog } from '../components/forms'
import { IconAlert, IconBank, IconCard, IconLink, IconLock, IconPlus, IconSync, IconTrash } from '../components/icons'
import { Badge, Button, Card, EmptyState, ErrorState, inputClass, QueryState, Skeleton } from '../components/ui'
import { formatMoney } from '../lib/money'

const STATUS: Record<string, { label: string; tone: 'positive' | 'warning' | 'negative' | 'info' | 'neutral' }> = {
  UPDATED: { label: 'Em dia', tone: 'positive' },
  UPDATING: { label: 'Atualizando', tone: 'info' },
  LOGIN_ERROR: { label: 'Login recusado', tone: 'negative' },
  WAITING_USER_INPUT: { label: 'Esperando confirmação', tone: 'warning' },
  OUTDATED: { label: 'Desatualizada', tone: 'warning' },
}

export function OpenFinancePanel() {
  const status = useOpenFinance()
  const connect = useConnectAccount()

  if (status.data === undefined) {
    return (
      <QueryState query={status} loading={<Skeleton className="h-40 w-full rounded-card" />}>
        {() => null}
      </QueryState>
    )
  }
  const s = status.data

  if (!s.configurado) {
    return (
      <Card>
        <EmptyState title="Conexão com bancos ainda não ativada" cena="banco">
          <div className="space-y-3 text-left">
            <p>
              O cofrinho usa a <strong>Pluggy</strong> (Open Finance) para buscar os lançamentos direto do banco. Você faz login
              no banco dentro da janela da Pluggy: <strong>o cofrinho nunca vê a sua senha</strong>.
            </p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                Crie uma conta grátis em{' '}
                <a className="font-semibold text-brand-text underline" href="https://dashboard.pluggy.ai" target="_blank" rel="noreferrer">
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

  return (
    <>
      <Card
        title="Conectar banco"
        subtitle="Os lançamentos chegam sozinhos, com categoria sugerida e sem duplicar o que você já lançou pelo bot."
        action={
          <Button variant="primary" icon={IconPlus} onClick={() => connect.open('banco')}>
            Conectar banco
          </Button>
        }
      >
        <ul className="grid gap-2 text-caption text-text-muted sm:grid-cols-3">
          <li className="flex gap-2">
            <IconLock className="size-4 shrink-0 text-brand-text" />
            Login feito na janela da Pluggy; o cofrinho não vê nem guarda a sua senha.
          </li>
          <li className="flex gap-2">
            <IconLink className="size-4 shrink-0 text-brand-text" />
            Depois, escolha qual conta do cofrinho recebe cada conta ou cartão do banco.
          </li>
          <li className="flex gap-2">
            <IconTrash className="size-4 shrink-0 text-brand-text" />
            Desconectar apaga o acesso na Pluggy; o que já foi importado fica.
          </li>
        </ul>
        {s.includeSandbox && (
          <p className="mt-3 rounded-control bg-info-soft px-3 py-2 text-caption text-info">
            Modo de teste ligado: escolha <strong>Pluggy Bank</strong> e entre com usuário <code>user-ok</code> e senha{' '}
            <code>password-ok</code>.
          </p>
        )}
      </Card>

      {s.conexoes.map((c) => (
        <ConexaoCard key={c.id} conexao={c} onReconectar={() => connect.reconnect(c)} />
      ))}
    </>
  )
}

function ConexaoCard({ conexao: c, onReconectar }: { conexao: ConexaoBancaria; onReconectar: () => void }) {
  const { accounts } = useScope()
  const sincronizar = useSyncConnection()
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
          <IconBank className="size-5 text-text-muted" /> {c.banco} <Badge tone={st.tone}>{st.label}</Badge>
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
            icon={IconSync}
            loading={sincronizar.isPending}
            disabled={ligadas === 0}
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
      {c.erro && (
        <p className="mb-3 flex items-start gap-2 text-body text-negative">
          <IconAlert className="mt-0.5 size-4 shrink-0" />
          {c.erro}
        </p>
      )}
      {sincronizar.data && <SyncResult r={sincronizar.data} />}
      {sincronizar.error || ligar.error ? (
        <ErrorState error={sincronizar.error ?? ligar.error} onRetry={sincronizar.error ? () => sincronizar.mutate({ id: c.id }) : undefined} />
      ) : null}

      <ul className="-mx-5 divide-y divide-border sm:-mx-6">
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
      <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-fill text-text-muted" aria-hidden>
        {cartao ? <IconCard className="size-4" /> : <IconBank className="size-4" />}
      </span>
      <div className="min-w-0 flex-1 basis-40">
        <p className="truncate text-body font-semibold">{conta.nome}</p>
        <p className="truncate text-caption text-text-muted">
          {cartao ? 'Cartão' : 'Conta'}
          {conta.numero ? ` · ${conta.numero}` : ''}
          {conta.saldo !== null && conta.moeda ? ` · saldo no banco ${formatMoney(conta.saldo, conta.moeda)}` : ''}
        </p>
      </div>
      <label className="flex w-full items-center gap-2 text-caption font-semibold text-text-muted sm:w-auto">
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
    <div role="status" className="mb-3 space-y-1 rounded-control bg-positive-soft px-3 py-2 text-body text-positive">
      <p className="font-semibold">
        {r.importadas === 0 ? 'Tudo em dia: nada novo.' : `${r.importadas} lançamentos novos importados.`}
      </p>
      {r.contas.map((c) => (
        <p key={c.nome} className="text-caption">
          {c.nome} → {c.accountNome}: {c.importadas} novos
          {c.parecidas > 0 && `, ${c.parecidas} pulados por já estarem lançados à mão`}
        </p>
      ))}
      {r.avisos.map((a) => (
        <p key={a} className="flex items-start gap-1.5 text-caption text-warning">
          <IconAlert className="mt-0.5 size-3.5 shrink-0" />
          {a}
        </p>
      ))}
    </div>
  )
}
