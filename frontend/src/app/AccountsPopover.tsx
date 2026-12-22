import { useState } from 'react'

import { useOpenFinance } from '../api/hooks'
import type { Account, ConexaoBancaria, DisplayCurrency, Moeda } from '../api/types'
import { IconAlert, IconCard, IconCheck, IconChevronDown, IconPencil, IconPlus, IconSync, IconWallet } from '../components/icons'
import { Button, ButtonLink, Money, Popover, Select, usePopoverClose } from '../components/ui'
import { href } from '../lib/router'
import { haQuanto } from '../lib/sync'
import { useConnectAccount } from './connect/ConnectAccount'
import { useScope } from './scope'
import { parseScopeKey, scopeKey } from './scopeKey'

const MOEDA_NOME: Record<Moeda, string> = { BRL: 'reais', EUR: 'euros' }
const GRUPO_NOME: Record<Moeda, string> = { BRL: 'Reais (BRL)', EUR: 'Euros (EUR)' }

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
  const { accounts, scope } = useScope()
  const of = useOpenFinance()
  const [aberto, setAberto] = useState(false)

  const conexaoDe = new Map<number, ConexaoBancaria>()
  for (const c of of.data?.conexoes ?? []) for (const a of c.contas) if (a.accountId !== null) conexaoDe.set(a.accountId, c)
  const comErro = accounts.some((a) => situacao(conexaoDe.get(a.id)).tom === 'erro')

  const rotulo =
    scope.kind === 'account'
      ? (accounts.find((a) => a.id === scope.id)?.nome ?? 'Conta')
      : accounts.length === 0
        ? 'Contas'
        : `Todas em ${MOEDA_NOME[scope.moeda]}`

  return (
    <Popover
      open={aberto}
      onOpenChange={setAberto}
      title="Suas contas"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          className="flex h-11 max-w-56 items-center gap-2 rounded-full border border-border bg-surface pr-3 pl-3.5 text-body font-semibold transition-colors duration-fast hover:bg-fill pointer-fine:h-10"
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
  const { accounts, moedas, scope, setScope, display, setDisplay } = useScope()
  const of = useOpenFinance()
  const connect = useConnectAccount()
  const fechar = usePopoverClose()

  const conexaoDe = new Map<number, ConexaoBancaria>()
  for (const c of of.data?.conexoes ?? []) for (const a of c.contas) if (a.accountId !== null) conexaoDe.set(a.accountId, c)

  return (
    <div className="space-y-4">
      {accounts.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          <Select
            label="Vendo"
            className="col-span-2"
            value={scopeKey(scope)}
            onChange={(e) => setScope(parseScopeKey(e.target.value))}
          >
            <optgroup label="Todas as contas">
              {moedas.map((m) => (
                <option key={m} value={`moeda:${m}`}>
                  Todas em {MOEDA_NOME[m]}
                </option>
              ))}
            </optgroup>
            <optgroup label="Uma conta">
              {accounts.map((a) => (
                <option key={a.id} value={`conta:${a.id}`}>
                  {a.nome}
                </option>
              ))}
            </optgroup>
          </Select>
          <Select label="Exibir em" value={display} onChange={(e) => setDisplay(e.target.value as DisplayCurrency)}>
            <option value="BRL">R$</option>
            <option value="EUR">€</option>
            <option value="USD">US$</option>
          </Select>
        </div>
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
                  <span className="block truncate text-body font-semibold">{a.nome}</span>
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
