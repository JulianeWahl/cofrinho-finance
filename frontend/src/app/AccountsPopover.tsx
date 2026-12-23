import { useState } from 'react'

import { useOpenFinance } from '../api/hooks'
import type { Account, ConexaoBancaria, Exibir, Moeda } from '../api/types'
import { IconAlert, IconCard, IconCheck, IconChevronDown, IconPencil, IconPlus, IconSync, IconWallet } from '../components/icons'
import { MoedaBadge } from '../components/accounts/MoedaBadge'
import { Button, ButtonLink, Money, Popover, usePopoverClose } from '../components/ui'
import { href } from '../lib/router'
import { haQuanto } from '../lib/sync'
import { useConnectAccount } from './connect/ConnectAccount'
import { useScope } from './scope'
import type { Scope } from './scopeKey'

const MOEDA_NOME: Record<Moeda, string> = { BRL: 'reais', EUR: 'euros', USD: 'dólares' }
const GRUPO_NOME: Record<Moeda, string> = { BRL: 'Reais (BRL)', EUR: 'Euros (EUR)', USD: 'Dólares (USD)' }
const EXIBIR: { value: Exibir; label: string }[] = [
  { value: 'SEPARADAS', label: 'Moedas separadas' },
  { value: 'BRL', label: 'Tudo em R$' },
  { value: 'EUR', label: 'Tudo em €' },
  { value: 'USD', label: 'Tudo em US$' },
]

/** "Todas", "Todas em euros" ou o nome da conta. */
function rotuloContas(scope: Scope, accounts: Account[]): string {
  if (scope.kind === 'account') return accounts.find((a) => a.id === scope.id)?.nome ?? 'Conta'
  return scope.kind === 'moeda' ? `Todas em ${MOEDA_NOME[scope.moeda]}` : 'Todas'
}

/** Botão de opção (rádio de verdade, para teclado e leitor de tela). */
function Opcao({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-border px-3 text-body transition-colors duration-fast hover:bg-fill has-checked:border-brand has-checked:bg-brand-soft has-checked:font-semibold has-focus-visible:outline-2 has-focus-visible:outline-focus pointer-fine:min-h-10">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <span
        aria-hidden
        className={`size-3.5 shrink-0 rounded-full border-2 ${checked ? 'border-brand bg-brand' : 'border-border-strong'}`}
      />
      {children}
    </label>
  )
}

type Situacao = { tom: 'ok' | 'erro' | 'rodando' | 'manual'; texto: string }

function situacao(c: ConexaoBancaria | undefined): Situacao {
  if (!c) return { tom: 'manual', texto: 'Manual' }
  if (c.erro || c.status === 'LOGIN_ERROR' || c.status === 'WAITING_USER_INPUT') return { tom: 'erro', texto: 'Pede login' }
  if (c.status === 'UPDATING') return { tom: 'rodando', texto: 'Atualizando…' }
  return { tom: 'ok', texto: c.ultimaSync ? `Em dia · ${haQuanto(c.ultimaSync)}` : 'Conectada' }
}

const SIT_ICON = { ok: IconCheck, erro: IconAlert, rodando: IconSync, manual: IconPencil }
const SIT_COR = { ok: 'text-positive', erro: 'text-negative', rodando: 'text-info', manual: 'text-text-subtle' }

/** Botão "Contas" do topo: o que estou vendo, saldos por moeda, conexões e "Adicionar conta". */
export function AccountsPopover() {
  const { accounts, scope, exibir } = useScope()
  const of = useOpenFinance()
  const [aberto, setAberto] = useState(false)

  const conexaoDe = new Map<number, ConexaoBancaria>()
  for (const c of of.data?.conexoes ?? []) for (const a of c.contas) if (a.accountId !== null) conexaoDe.set(a.accountId, c)
  const comErro = accounts.some((a) => situacao(conexaoDe.get(a.id)).tom === 'erro')

  const rotulo =
    accounts.length === 0
      ? 'Contas'
      : `${rotuloContas(scope, accounts)} · ${EXIBIR.find((e) => e.value === exibir)?.label ?? ''}`

  return (
    <Popover
      open={aberto}
      onOpenChange={setAberto}
      title="Suas contas"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          className="flex h-11 max-w-80 items-center gap-2 rounded-full border border-border bg-surface pr-3 pl-3.5 text-body font-semibold transition-colors duration-fast hover:bg-fill pointer-fine:h-10"
        >
          <IconWallet className="size-4 shrink-0 text-brand-text" />
          <span className="truncate">{rotulo}</span>
          {comErro && (
            <>
              <IconAlert className="size-4 shrink-0 text-negative" />
              <span className="sr-only">(um banco precisa reconectar)</span>
            </>
          )}
          <IconChevronDown className="size-4 shrink-0 text-text-muted" />
        </button>
      )}
    >
      <Conteudo />
    </Popover>
  )
}

/** Conteúdo do popover (componente próprio para poder usar usePopoverClose). */
function Conteudo() {
  const { accounts, moedas, scope, setScope, exibir, setExibir } = useScope()
  const of = useOpenFinance()
  const connect = useConnectAccount()
  const fechar = usePopoverClose()

  const conexaoDe = new Map<number, ConexaoBancaria>()
  for (const c of of.data?.conexoes ?? []) for (const a of c.contas) if (a.accountId !== null) conexaoDe.set(a.accountId, c)

  return (
    <div className="space-y-4">
      {accounts.length > 0 && (
        <fieldset>
          <legend className="mb-2 px-1 text-caption font-semibold tracking-wide text-text-muted uppercase">Contas</legend>
          <div className="grid grid-cols-2 gap-2">
            <Opcao name="contas" checked={scope.kind === 'todas'} onChange={() => setScope({ kind: 'todas' })}>
              Todas
            </Opcao>
            {moedas.length > 1 &&
              moedas.map((m) => (
                <Opcao
                  key={m}
                  name="contas"
                  checked={scope.kind === 'moeda' && scope.moeda === m}
                  onChange={() => setScope({ kind: 'moeda', moeda: m })}
                >
                  {`Todas em ${MOEDA_NOME[m]}`}
                </Opcao>
              ))}
          </div>
          <p className="mt-2 px-1 text-caption text-text-subtle">Ou escolha uma conta na lista abaixo.</p>
        </fieldset>
      )}

      {accounts.length === 0 ? (
        <p className="text-body text-text-muted">Nenhuma conta ainda. Conecte um banco ou crie uma conta manual.</p>
      ) : (
        moedas.map((m) => (
          <Grupo
            key={m}
            moeda={m}
            contas={accounts.filter((a) => a.moeda === m)}
            conexaoDe={conexaoDe}
            ativa={scope.kind === 'account' ? scope.id : null}
            onEscolher={(id) => setScope({ kind: 'account', id })}
            onReconectar={(c) => {
              fechar()
              connect.reconnect(c)
            }}
          />
        ))
      )}

      {accounts.length > 0 && (
        <div className="border-t border-border pt-4">
        <fieldset>
          <legend className="mb-2 px-1 text-caption font-semibold tracking-wide text-text-muted uppercase">Exibir em</legend>
          <div className="grid grid-cols-2 gap-2">
            {EXIBIR.map((e) => (
              <Opcao key={e.value} name="exibir" checked={exibir === e.value} onChange={() => setExibir(e.value)}>
                {e.label}
              </Opcao>
            ))}
          </div>
          <p className="mt-2 px-1 text-caption text-text-subtle">
            Separadas: cada valor na moeda da sua conta, sem conversão.
          </p>
        </fieldset>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 border-t border-border pt-4">
        <Button
          variant="primary"
          icon={IconPlus}
          onClick={() => {
            fechar()
            connect.open()
          }}
        >
          Adicionar conta
        </Button>
        <ButtonLink href={href('/config', { secao: 'contas' })}>Gerenciar</ButtonLink>
      </div>
    </div>
  )
}

function Grupo({
  moeda,
  contas,
  conexaoDe,
  ativa,
  onEscolher,
  onReconectar,
}: {
  moeda: Moeda
  contas: Account[]
  conexaoDe: Map<number, ConexaoBancaria>
  ativa: number | null
  onEscolher: (id: number) => void
  onReconectar: (c: ConexaoBancaria) => void
}) {
  const total = contas.filter((a) => a.tipo !== 'CARTAO').reduce((s, a) => s + a.saldoAtual, 0)
  const tituloId = `grupo-${moeda}`
  return (
    <section aria-labelledby={tituloId}>
      <div className="mb-1 flex items-baseline justify-between px-1">
        <h3 id={tituloId} className="text-caption font-semibold tracking-wide text-text-muted uppercase">
          {GRUPO_NOME[moeda]}
        </h3>
        <Money value={total} currency={moeda} className="text-caption font-semibold text-text-muted" />
      </div>
      <ul className="space-y-0.5">
        {contas.map((a) => {
          const c = conexaoDe.get(a.id)
          const sit = situacao(c)
          const Sit = SIT_ICON[sit.tom]
          return (
            <li key={a.id} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onEscolher(a.id)}
                aria-current={ativa === a.id ? 'true' : undefined}
                className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-control px-2 py-1.5 text-left transition-colors duration-fast hover:bg-fill ${
                  ativa === a.id ? 'bg-fill' : ''
                }`}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-fill text-text-muted">
                  {a.tipo === 'CARTAO' ? <IconCard className="size-4" /> : <IconWallet className="size-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-body font-semibold">{a.nome}</span>
                    <MoedaBadge moeda={a.moeda} />
                  </span>
                  <span className="flex items-center gap-1 text-caption text-text-muted">
                    <Sit className={`size-3.5 shrink-0 ${SIT_COR[sit.tom]} ${sit.tom === 'rodando' ? 'animate-spin' : ''}`} />
                    <span className="truncate">{sit.texto}</span>
                  </span>
                </span>
                <Money value={a.saldoAtual} currency={a.moeda} className="text-body font-semibold" />
              </button>
              {sit.tom === 'erro' && c && (
                <Button size="sm" onClick={() => onReconectar(c)} aria-label={`Reconectar ${c.banco}`}>
                  Reconectar
                </Button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
