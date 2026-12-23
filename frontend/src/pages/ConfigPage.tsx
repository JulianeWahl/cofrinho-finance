import { useEffect, useState } from 'react'
import type { ComponentType, SVGProps } from 'react'

import { useApiMutation, useConvites, useMe, useOpenFinance, useTrocarAvatar } from '../api/hooks'
import type { Account, ConexaoBancaria, ConviteCriado, Mensagem, Moeda, SituacaoConvite } from '../api/types'
import { useConnectAccount } from '../app/connect/ConnectAccount'
import { useScope } from '../app/scope'
import { useAuth } from '../auth/AuthContext'
import { AccountForm } from '../components/accounts/AccountForm'
import { TIPO_NOME } from '../components/accounts/tipos'
import { CampoSenha } from '../components/auth/CampoSenha'
import { Avatar, AVATARES_DISPONIVEIS } from '../components/Avatar'
import { ThemeSwitch } from '../components/ThemeSwitch'
import { IconBank, IconCheck, IconLink, IconLogout, IconPalette, IconPlus, IconSync, IconUser, IconWallet } from '../components/icons'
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
  Segmented,
  Switch,
  TextInput,
} from '../components/ui'
import { descreverCotacao, useRates } from '../lib/fx'
import { href, replaceQuery, useRouteQuery } from '../lib/router'
import { medirSenha } from '../lib/senha'
import { useTheme } from '../lib/theme'
import { CopyButton } from './BotPage'
import { ImportPage } from './ImportPage'
import { erroDoCampo } from '../api/client'
import { contagem, erroEmail, LIMITES } from '../lib/limites'

type Secao = 'perfil' | 'aparencia' | 'contas' | 'importar' | 'convites'

const SECOES: { id: Secao; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { id: 'perfil', label: 'Perfil', icon: IconUser },
  { id: 'aparencia', label: 'Aparência', icon: IconPalette },
  { id: 'contas', label: 'Contas e cartões', icon: IconWallet },
  { id: 'importar', label: 'Importar e bancos', icon: IconBank },
  { id: 'convites', label: 'Convites', icon: IconLink },
]

/** Convites só aparecem para quem administra o cofrinho. */
const SO_ADMIN: Secao[] = ['convites']

export function ConfigPage() {
  const q = useRouteQuery()
  const me = useMe(true)
  const secoes = SECOES.filter((s) => !SO_ADMIN.includes(s.id) || me.data?.admin)
  const pedida = q.get('secao')
  const secao: Secao = secoes.some((s) => s.id === pedida) ? (pedida as Secao) : 'perfil'

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="min-w-0 space-y-4 lg:w-56 lg:shrink-0">
        <h1 className="text-h1">Configurações</h1>
        <nav
          aria-label="Seções das configurações"
          className="-mx-4 flex gap-2 overflow-x-auto overflow-y-hidden px-4 pb-1 scrollbar-none lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0"
        >
          {secoes.map((s) => {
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
        {secao === 'convites' && <Convites />}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- perfil

function Perfil() {
  const me = useMe(true)
  const { logout } = useAuth()
  const [nome, setNome] = useState<string | null>(null)
  const salvar = useApiMutation<{ nome: string }, { nome: string }>('PATCH', () => '/auth/me', {
    salvo: (r) => `O cofrinho agora te chama de ${r.nome}.`,
  })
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
            <Field label="Nome" error={erroDoCampo(salvar.error, 'nome')} hint={contagem(valor, LIMITES.nome)}>
              <TextInput required maxLength={LIMITES.nome} value={valor} onChange={(e) => setNome(e.target.value)} />
            </Field>
            <Field label="E-mail de acesso" hint="É o seu login e não muda por aqui.">
              <TextInput value={me.data?.email ?? ''} readOnly disabled />
            </Field>
          </div>
          {salvar.error ? <ErrorState error={salvar.error} /> : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button onClick={logout}>
              <IconLogout className="size-4" /> Sair
            </Button>
            <div className="flex items-center gap-3">
              <Button type="submit" variant="primary" disabled={!mudou || salvar.isPending}>
                {salvar.isPending ? 'Salvando…' : 'Salvar'}
              </Button>
            </div>
          </div>
        </form>
      </Card>
      <TrocarSenha email={me.data?.email ?? ''} />
    </>
  )
}

/** Pede a senha atual; os outros aparelhos conectados saem (a sessão daqui continua). */
function TrocarSenha({ email }: { email: string }) {
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [erroLocal, setErroLocal] = useState<string | null>(null)
  const trocar = useApiMutation<{ senhaAtual: string; senhaNova: string }, Mensagem>('PUT', () => '/auth/senha', {
    salvo: (r) => r.mensagem,
  })
  const forca = medirSenha(nova, email)

  return (
    <Card title="Senha" subtitle="Ao trocar, os outros aparelhos conectados saem da conta.">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!forca.aceita) {
            setErroLocal(forca.dica ?? 'Escolha uma senha mais forte.')
            return
          }
          setErroLocal(null)
          trocar.mutate(
            { senhaAtual: atual, senhaNova: nova },
            {
              onSuccess: () => {
                setAtual('')
                setNova('')
              },
            },
          )
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoSenha label="Senha atual" autoComplete="current-password" required value={atual} onChange={setAtual} />
          <CampoSenha label="Senha nova" autoComplete="new-password" required medir email={email} value={nova} onChange={setNova} />
        </div>
        {erroLocal ? <ErrorState error={new Error(erroLocal)} /> : trocar.error ? <ErrorState error={trocar.error} /> : null}
        <div className="flex justify-end">
          <Button type="submit" variant="primary" loading={trocar.isPending} disabled={!atual || !nova}>
            {trocar.isPending ? 'Trocando…' : 'Trocar senha'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

// ------------------------------------------------------------- convites

const SITUACAO: Record<SituacaoConvite, { rotulo: string; tom: 'brand' | 'positive' | 'neutral' }> = {
  PENDENTE: { rotulo: 'Esperando', tom: 'brand' },
  USADO: { rotulo: 'Usado', tom: 'positive' },
  VENCIDO: { rotulo: 'Vencido', tom: 'neutral' },
}

/** "2026-12-25T13:05:00Z" → "25/12 às 10:05" (no fuso deste aparelho). */
function quando(instante: string): string {
  const d = new Date(instante)
  const dia = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `${dia} às ${hora}`
}

function Convites() {
  const convites = useConvites(true)
  const [email, setEmail] = useState('')
  const [criado, setCriado] = useState<ConviteCriado | null>(null)
  const gerar = useApiMutation<{ email: string | null }, ConviteCriado>('POST', () => '/admin/convites', {
    salvo: (r) => (r.email ? `Convite para ${r.email} criado.` : 'Convite criado.'),
  })
  const cancelar = useApiMutation<{ id: number }>('DELETE', (b) => `/admin/convites/${b.id}`, {
    salvo: 'Convite cancelado.',
  })

  return (
    <>
      <PageHeader
        as="h2"
        title="Convites"
        subtitle="Quem recebe o link cria uma conta neste cofrinho, com dados só dela. Cada link vale 7 dias e uma vez."
      />
      <Card>
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault()
            if (erroEmail(email)) return
            gerar.mutate(
              { email: email.trim() || null },
              {
                onSuccess: (r) => {
                  setCriado(r)
                  setEmail('')
                },
              },
            )
          }}
        >
          <div className="min-w-0 flex-1">
            <Field
              label="E-mail de quem vai receber (opcional)"
              hint="Com e-mail, o link só serve para ele."
              error={erroEmail(email) ?? erroDoCampo(gerar.error, 'email')}
            >
              <TextInput type="email" maxLength={LIMITES.email} aria-invalid={!!erroEmail(email)} value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
          </div>
          <Button type="submit" variant="primary" icon={IconPlus} loading={gerar.isPending} className="sm:mb-6">
            Gerar convite
          </Button>
        </form>
        {gerar.error ? <ErrorState error={gerar.error} /> : null}
        {criado && (
          <div className="mt-4 space-y-2 rounded-control bg-fill p-4">
            <p className="text-body font-semibold">Link do convite</p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate text-body text-brand-text">{criado.link}</code>
              <CopyButton texto={criado.link} />
            </div>
            <p className="text-caption text-text-muted">
              Mande por onde preferir. Vale até {quando(criado.expiraEm)}. Ele não aparece de novo depois que você sair daqui.
            </p>
          </div>
        )}
      </Card>

      <Card title="Convites gerados">
        {convites.isPending ? (
          <p className="text-body text-text-muted">Carregando…</p>
        ) : convites.error ? (
          <ErrorState error={convites.error} />
        ) : convites.data.length === 0 ? (
          <p className="text-body text-text-muted">Nenhum convite ainda.</p>
        ) : (
          <ul className="divide-y divide-border">
            {convites.data.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
                <span className="min-w-0 flex-1 basis-48">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-body font-semibold">{c.email ?? 'Qualquer e-mail'}</span>
                    <Badge tone={SITUACAO[c.situacao].tom}>{SITUACAO[c.situacao].rotulo}</Badge>
                  </span>
                  <span className="block truncate text-caption text-text-muted">
                    {c.situacao === 'USADO' && c.usadoEm
                      ? `${c.usadoPor ?? 'Conta apagada'} entrou em ${quando(c.usadoEm)}`
                      : c.situacao === 'PENDENTE'
                        ? `Vale até ${quando(c.expiraEm)}`
                        : `Venceu em ${quando(c.expiraEm)}`}
                  </span>
                </span>
                {c.situacao !== 'USADO' && (
                  <Button
                    variant="danger-quiet"
                    size="sm"
                    loading={cancelar.isPending && cancelar.variables?.id === c.id}
                    onClick={() => cancelar.mutate({ id: c.id })}
                  >
                    {c.situacao === 'PENDENTE' ? 'Cancelar' : 'Apagar'}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}

// ------------------------------------------------------------- aparência

function Aparencia() {
  const { resolved } = useTheme()
  return (
    <>
      <PageHeader as="h2" title="Aparência" subtitle="Seu gatinho, o tema e a moeda da tela." />
      <EscolherAvatar />
      <Card>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-body font-semibold">Tema {resolved === 'dark' ? 'escuro' : 'claro'}</p>
            <p className="text-caption text-text-muted">Toque no interruptor para trocar.</p>
          </div>
          <ThemeSwitch />
        </div>
      </Card>
      <Conversao />
    </>
  )
}

/**
 * Grade com os 10 gatinhos (um grupo de rádios: setas trocam, o atual fica marcado).
 * A troca salva na hora, na sua conta (vale em qualquer aparelho).
 */
function EscolherAvatar() {
  const me = useMe(true)
  const trocar = useTrocarAvatar()
  const atual = me.data?.avatar
  return (
    <Card>
      <fieldset>
        <legend className="text-body font-semibold">Seu gatinho</legend>
        <p className="text-caption text-text-muted">Aparece no menu e no topo. Fica salvo na sua conta.</p>
        <div className="mt-4 grid grid-cols-5 gap-2 sm:gap-3">
          {AVATARES_DISPONIVEIS.map((n) => {
            const marcado = atual === n
            return (
              <label
                key={n}
                className={`relative flex cursor-pointer items-center justify-center rounded-card border-2 p-1.5 transition-colors duration-fast has-focus-visible:outline-2 has-focus-visible:outline-focus ${
                  marcado ? 'border-brand bg-brand-soft' : 'border-transparent hover:bg-fill'
                }`}
              >
                <input
                  type="radio"
                  name="avatar"
                  value={n}
                  checked={marcado}
                  onChange={() => trocar.mutate(n)}
                  className="sr-only"
                  aria-label={`Gatinho ${n}`}
                />
                <Avatar avatar={n} className="size-full max-w-20" px={80} />
                {marcado && (
                  <span className="absolute top-0.5 right-0.5 flex size-5 items-center justify-center rounded-full bg-brand text-on-brand shadow-raised">
                    <IconCheck className="size-3.5" />
                  </span>
                )}
              </label>
            )
          })}
        </div>
        {trocar.error ? <ErrorState error={trocar.error} /> : null}
      </fieldset>
    </Card>
  )
}

const MOEDA_OPCOES: { value: Moeda; label: string }[] = [
  { value: 'BRL', label: 'R$ real' },
  { value: 'EUR', label: '€ euro' },
  { value: 'USD', label: 'US$ dólar' },
]

/**
 * Desligada (o padrão), a tela mostra uma moeda por vez, nas abas do topo.
 * Ligada, soma tudo convertido para a moeda escolhida, dizendo a fonte e a data da cotação.
 */
function Conversao() {
  const { converter, setConverter, aba } = useScope()
  const rates = useRates()
  const ligada = converter !== null
  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div>
          <label htmlFor="converter-tudo" className="text-body font-semibold">
            Converter tudo para uma moeda
          </label>
          <p id="converter-ajuda" className="text-caption text-text-muted">
            {ligada
              ? 'A tela soma todas as moedas, convertidas só para exibição. Cada conta continua na sua moeda.'
              : 'Desligada: a tela mostra uma moeda por vez, nas abas R$ | € | US$ do topo.'}
          </p>
        </div>
        <Switch
          id="converter-tudo"
          aria-describedby="converter-ajuda"
          checked={ligada}
          onCheckedChange={(v) => setConverter(v ? (aba ?? 'BRL') : null)}
          className="mt-0.5"
        />
      </div>
      {ligada && (
        <div className="mt-4 space-y-2">
          <Segmented<Moeda> label="Converter para" value={converter} onChange={setConverter} options={MOEDA_OPCOES} />
          <p className="text-caption text-text-subtle">
            Cotação: {descreverCotacao(rates.data?.fonte, rates.data?.date)}.
          </p>
        </div>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------- contas

function Contas({ abrirNova }: { abrirNova: boolean }) {
  const { accounts } = useScope()
  const of = useOpenFinance()
  const connect = useConnectAccount()
  const [editando, setEditando] = useState<Account | null>(null)
  const [apagando, setApagando] = useState<Account | null>(null)
  const apagar = useApiMutation<{ id: number; nome: string }>('DELETE', (b) => `/accounts/${b.id}`, {
    salvo: (_, b) => `${b.nome} foi excluída.`,
  })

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
        onConfirm={() => apagando && apagar.mutate({ id: apagando.id, nome: apagando.nome }, { onSuccess: () => setApagando(null) })}
      >
        Isso apaga a conta <b className="text-text">e todos os lançamentos, parcelamentos e assinaturas dela</b>. As
        transferências com outras contas também somem dos dois lados. Não dá para desfazer.
      </ConfirmDialog>
    </>
  )
}
