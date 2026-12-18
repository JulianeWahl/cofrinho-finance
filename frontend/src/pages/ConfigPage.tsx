import { useEffect, useState } from 'react'
import type { ComponentType, SVGProps } from 'react'

import { useApiMutation, useMe, useOpenFinance } from '../api/hooks'
import type { Account, ConexaoBancaria } from '../api/types'
import { useConnectAccount } from '../app/connect/ConnectAccount'
import { useScope } from '../app/scope'
import { useAuth } from '../auth/AuthContext'
import { AccountForm, TIPO_NOME } from '../components/accounts/AccountForm'
import { ThemeToggle } from '../components/fancy/ThemeToggle'
import { IconBank, IconCheck, IconLogout, IconPalette, IconPlus, IconSync, IconUser, IconWallet } from '../components/icons'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  ErrorState,
  Field,
  Money,
  PageHeader,
  TextInput,
} from '../components/ui'
import { href, replaceQuery, useRouteQuery } from '../lib/router'
import { useTheme } from '../lib/theme'
import { ImportPage } from './ImportPage'

type Secao = 'perfil' | 'aparencia' | 'contas' | 'importar'

const SECOES: { id: Secao; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { id: 'perfil', label: 'Perfil', icon: IconUser },
  { id: 'aparencia', label: 'Aparência', icon: IconPalette },
  { id: 'contas', label: 'Contas e cartões', icon: IconWallet },
  { id: 'importar', label: 'Importar e bancos', icon: IconBank },
]

export function ConfigPage() {
  const q = useRouteQuery()
  const pedida = q.get('secao')
  const secao: Secao = SECOES.some((s) => s.id === pedida) ? (pedida as Secao) : 'perfil'

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="min-w-0 space-y-4 lg:w-56 lg:shrink-0">
        <h1 className="text-h1">Configurações</h1>
        <nav
          aria-label="Seções das configurações"
          className="-mx-4 flex gap-2 overflow-x-auto overflow-y-hidden px-4 pb-1 scrollbar-none lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0"
        >
          {SECOES.map((s) => {
            const ativa = s.id === secao
            return (
              <a
                key={s.id}
                href={href('/config', { secao: s.id })}
                aria-current={ativa ? 'page' : undefined}
                className={`flex h-11 shrink-0 items-center gap-2.5 rounded-full px-3.5 text-body font-semibold whitespace-nowrap transition-colors duration-fast pointer-fine:h-10 lg:rounded-control ${
                  ativa ? 'bg-fill text-text' : 'text-text-muted hover:bg-fill hover:text-text'
                }`}
              >
                <s.icon className={`size-4 shrink-0 ${ativa ? 'text-brand-text' : ''}`} />
                {s.label}
              </a>
            )
          })}
        </nav>
      </div>

      <div className="min-w-0 flex-1 space-y-5">
        {secao === 'perfil' && <Perfil />}
        {secao === 'aparencia' && <Aparencia />}
        {secao === 'contas' && <Contas abrirNova={q.get('nova') === '1'} />}
        {secao === 'importar' && <ImportPage />}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- perfil

function Perfil() {
  const me = useMe(true)
  const { logout } = useAuth()
  const [nome, setNome] = useState<string | null>(null)
  const salvar = useApiMutation<{ nome: string }>('PATCH', () => '/auth/me')
  const valor = nome ?? me.data?.nome ?? ''
  const mudou = nome !== null && nome.trim() !== '' && nome.trim() !== me.data?.nome

  return (
    <>
      <PageHeader as="h2" title="Perfil" subtitle="Como o cofrinho te chama." />
      <Card>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (mudou) salvar.mutate({ nome: valor.trim() }, { onSuccess: () => setNome(null) })
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome">
              <TextInput required maxLength={100} value={valor} onChange={(e) => setNome(e.target.value)} />
            </Field>
            <Field label="E-mail de acesso" hint="O e-mail e a senha ficam no arquivo .env do servidor.">
              <TextInput value={me.data?.email ?? ''} readOnly disabled />
            </Field>
          </div>
          {salvar.error ? <ErrorState error={salvar.error} /> : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button onClick={logout}>
              <IconLogout className="size-4" /> Sair
            </Button>
            <div className="flex items-center gap-3">
              {salvar.isSuccess && !mudou && <span role="status" className="flex items-center gap-1 text-caption text-positive"><IconCheck className="size-4" /> Salvo</span>}
              <Button type="submit" variant="primary" disabled={!mudou || salvar.isPending}>
                {salvar.isPending ? 'Salvando…' : 'Salvar'}
              </Button>
            </div>
          </div>
        </form>
      </Card>
    </>
  )
}

// ------------------------------------------------------------- aparência

function Aparencia() {
  const { resolved } = useTheme()
  return (
    <>
      <PageHeader as="h2" title="Aparência" subtitle="Claro ou all black. Fica salvo neste navegador." />
      <Card>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-body font-semibold">Tema {resolved === 'dark' ? 'escuro' : 'claro'}</p>
            <p className="text-caption text-text-muted">Toque no interruptor para trocar.</p>
          </div>
          <ThemeToggle />
        </div>
      </Card>
    </>
  )
}

// ---------------------------------------------------------------- contas

function Contas({ abrirNova }: { abrirNova: boolean }) {
  const { accounts } = useScope()
  const of = useOpenFinance()
  const connect = useConnectAccount()
  const [editando, setEditando] = useState<Account | null>(null)
  const [apagando, setApagando] = useState<Account | null>(null)
  const apagar = useApiMutation<{ id: number }>('DELETE', (b) => `/accounts/${b.id}`)

  // endereço antigo "?nova=1": abre o diálogo de adicionar uma vez e limpa o endereço
  useEffect(() => {
    if (!abrirNova) return
    replaceQuery({ secao: 'contas' })
    connect.open()
  }, [abrirNova, connect])

  /** Conexão com banco que alimenta cada conta (para o "Reconectar"). */
  const conexaoDe = new Map<number, ConexaoBancaria>()
  for (const c of of.data?.conexoes ?? []) for (const a of c.contas) if (a.accountId !== null) conexaoDe.set(a.accountId, c)

  return (
    <>
      <PageHeader
        as="h2"
        title="Contas e cartões"
        subtitle="Renomeie, ajuste saldo inicial, limite e datas da fatura, ou entre de novo no banco."
        actions={
          <Button variant="primary" icon={IconPlus} onClick={() => connect.open()}>
            Adicionar conta
          </Button>
        }
      />
      <Card>
        {accounts.length === 0 ? (
          <p className="text-body text-text-muted">Nenhuma conta ainda. Adicione a primeira aqui ou pelo bot.</p>
        ) : (
          <ul className="divide-y divide-border">
            {accounts.map((a) => {
              const conexao = conexaoDe.get(a.id)
              return (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0"
                >
                  <span className="min-w-0 flex-1 basis-48">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-body font-semibold">{a.nome}</span>
                      <span className="shrink-0">
                        <Badge tone={a.tipo === 'CARTAO' ? 'brand' : 'neutral'}>{TIPO_NOME[a.tipo]}</Badge>
                      </span>
                    </span>
                    <span className="block truncate text-caption text-text-muted">
                      {[
                        a.instituicao,
                        a.moeda,
                        conexao ? `conectada (${conexao.banco})` : 'manual',
                        a.tipo === 'CARTAO' && `fecha dia ${a.diaFechamento}, vence dia ${a.diaVencimento}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <Money value={a.saldoAtual} currency={a.moeda} className="text-body font-semibold" />
                  <span className="flex w-full justify-end gap-1 sm:w-auto">
                    {conexao && (
                      <Button variant="ghost" size="sm" icon={IconSync} onClick={() => connect.reconnect(conexao)}>
                        Reconectar
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => setEditando(a)}>
                      Editar
                    </Button>
                    <Button variant="danger-quiet" size="sm" onClick={() => setApagando(a)}>
                      Excluir
                    </Button>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <Dialog open={editando !== null} title={`Editar ${editando?.nome ?? ''}`} onClose={() => setEditando(null)}>
        {editando && (
          <AccountForm
            key={editando.id}
            conta={editando}
            onCancel={() => setEditando(null)}
            onDone={() => setEditando(null)}
          />
        )}
      </Dialog>
      <ConfirmDialog
        open={apagando !== null}
        title={`Excluir ${apagando?.nome ?? ''}?`}
        pending={apagar.isPending}
        error={apagar.error}
        onClose={() => {
          setApagando(null)
          apagar.reset()
        }}
        onConfirm={() => apagando && apagar.mutate({ id: apagando.id }, { onSuccess: () => setApagando(null) })}
      >
        Isso apaga a conta <b className="text-text">e todos os lançamentos, parcelamentos e assinaturas dela</b>. As
        transferências com outras contas também somem dos dois lados. Não dá para desfazer.
      </ConfirmDialog>
    </>
  )
}
