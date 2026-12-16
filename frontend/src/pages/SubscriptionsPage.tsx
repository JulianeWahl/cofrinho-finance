import { useState } from 'react'

import { useApiMutation, useCategoryTree, useSubscriptions } from '../api/hooks'
import type { DetectResult, Periodicidade, Subscription } from '../api/types'
import { useScope } from '../app/scope'
import { AccountSelect, CategoryPicker, ConfirmDialog, Dialog, DialogForm, Field, TextInput } from '../components/forms'
import { IconCheck, IconClose, IconPlus, IconRepeat, IconSearch, IconSparkle, IconCalendar, IconCoins } from '../components/icons'
import { Badge, Button, Card, EmptyState, ErrorState, IconButton, Money, PageHeader, QueryState, Segmented, Skeleton, Stat } from '../components/ui'
import { useMoney } from '../lib/fx'
import type { Money as MoneyFx } from '../lib/fx'
import { quandoCobra } from '../lib/assinaturas'
import { formatDayMonth, formatMoney, parseMoney } from '../lib/money'
import { todayIso } from '../lib/month'
import { CurrencyNote, NoAccounts, ScopeGate, useScopeMatch } from './common'

export function SubscriptionsPage() {
  const [novo, setNovo] = useState(false)
  const detectar = useApiMutation<void, DetectResult>('POST', () => '/subscriptions/detect')
  return (
    <>
      <PageHeader
        title="Assinaturas"
        subtitle="Serviços que cobram todo mês (ou todo ano)."
        actions={
          <>
            <Button icon={IconSearch} onClick={() => detectar.mutate()} loading={detectar.isPending}>
              {detectar.isPending ? 'Procurando…' : 'Procurar assinaturas'}
            </Button>
            <Button variant="primary" icon={IconPlus} onClick={() => setNovo(true)}>
              Nova assinatura
            </Button>
          </>
        }
      />
      {detectar.error ? <ErrorState error={detectar.error} onRetry={() => detectar.mutate()} /> : null}
      {detectar.data && <DetectBanner result={detectar.data} onClose={() => detectar.reset()} />}
      <ScopeGate empty={<NoAccounts />}>
        <SubscriptionsContent onProcurar={() => detectar.mutate()} procurando={detectar.isPending} />
      </ScopeGate>
      <Dialog open={novo} title="Nova assinatura" onClose={() => setNovo(false)}>
        <NewSubscriptionForm onDone={() => setNovo(false)} />
      </Dialog>
    </>
  )
}

function DetectBanner({ result, onClose }: { result: DetectResult; onClose: () => void }) {
  const n = result.criadas.length
  return (
    <div role="status" className="flex items-start gap-3 rounded-card border border-border bg-brand-soft px-4 py-3 text-body">
      <span aria-hidden className="mt-0.5 text-brand-text">
        {n > 0 ? <IconSparkle className="size-5" /> : <IconCheck className="size-5" />}
      </span>
      <p className="flex-1 text-text">
        {n > 0 ? (
          <>
            Achei {n === 1 ? 'uma assinatura nova' : `${n} assinaturas novas`}:{' '}
            <strong>{result.criadas.map((s) => s.descricao).join(', ')}</strong>.
          </>
        ) : (
          'Nenhuma assinatura nova por aqui — está tudo cadastrado.'
        )}
        {result.vinculadas > 0 && ` ${result.vinculadas} cobranças antigas foram ligadas às assinaturas.`} Se alguma não for
        assinatura (aluguel, por exemplo), marque como "Não é assinatura".
      </p>
      <IconButton icon={IconClose} label="Fechar aviso" size="sm" onClick={onClose} />
    </div>
  )
}

type Acao = { tipo: 'excluir'; s: Subscription }

function SubscriptionsContent({ onProcurar, procurando }: { onProcurar: () => void; procurando: boolean }) {
  const { moeda, display } = useScope()
  const list = useSubscriptions()
  const match = useScopeMatch()
  const money = useMoney(moeda, display)
  const [acao, setAcao] = useState<Acao | null>(null)

  const salvar = useApiMutation<{ id: number } & Record<string, unknown>>('PUT', (b) => `/subscriptions/${b.id}`)
  const ignorar = useApiMutation<{ id: number; ignorada: boolean }>('PATCH', (b) => `/subscriptions/${b.id}/ignorada`)
  const excluir = useApiMutation<{ id: number }>('DELETE', (b) => `/subscriptions/${b.id}`)

  if (list.data === undefined) {
    return (
      <QueryState
        query={list}
        loading={
          <div className="space-y-5" aria-busy>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Stat key={i} label="" value="" loading />
              ))}
            </div>
            <Skeleton className="h-64 w-full rounded-card" />
          </div>
        }
      >
        {() => null}
      </QueryState>
    )
  }

  const itens = list.data.itens.filter(match)
  const m = (v: number) => <Money value={money.value(v)} currency={money.currency} />
  const ativas = itens.filter((s) => s.ativo)
  const pausadas = itens.filter((s) => !s.ativo && !s.ignorada)
  const ignoradas = itens.filter((s) => s.ignorada)
  const mensal = ativas.reduce((t, s) => t + s.valorMensal, 0)
  const proximas = [...ativas].sort((a, b) => a.proximaCobranca.localeCompare(b.proximaCobranca)).slice(0, 4)

  const setAtivo = (s: Subscription, ativo: boolean) =>
    salvar.mutate({
      id: s.id,
      accountId: s.accountId,
      categoryId: s.categoryId,
      descricao: s.descricao,
      valor: s.valor,
      periodicidade: s.periodicidade,
      proximaCobranca: s.proximaCobranca,
      ativo,
    })
  const busy = salvar.isPending || ignorar.isPending
  const erro = salvar.error ?? ignorar.error

  if (itens.length === 0) {
    return (
      <Card>
        <EmptyState
          title="Nenhuma assinatura ainda"
          action={
            <Button variant="primary" icon={IconSearch} onClick={onProcurar} loading={procurando}>
              Procurar assinaturas
            </Button>
          }
        >
          Toque em <strong>Procurar assinaturas</strong>: o cofrinho olha os seus gastos e encontra as cobranças que se repetem todo
          mês, como Netflix e Spotify.
        </EmptyState>
      </Card>
    )
  }

  return (
    <>
      <CurrencyNote money={money} source={moeda} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={IconRepeat} label="Por mês" value={m(mensal)} hint="anuais contam ÷ 12" />
        <Stat icon={IconCalendar} label="Por ano" value={m(mensal * 12)} hint="se nada mudar" />
        <Stat icon={IconCheck} label="Ativas" value={ativas.length} hint={pausadas.length ? `${pausadas.length} pausadas` : 'nenhuma pausada'} />
        <Stat icon={IconCoins} label="Média por serviço" value={ativas.length ? m(mensal / ativas.length) : '—'} hint="por mês" />
      </div>

      {erro ? <ErrorState error={erro} /> : null}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <Card title="Ativas" subtitle="Ordenadas pela próxima cobrança." className="min-w-0 lg:flex-1">
          {ativas.length === 0 ? (
            <p className="py-6 text-center text-body text-text-muted">Nenhuma assinatura ativa.</p>
          ) : (
            <ul className="-mx-5 divide-y divide-border sm:-mx-6">
              {ativas.map((s) => (
                <SubscriptionRow key={s.id} s={s} money={money}>
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => setAtivo(s, false)}>
                    Pausar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => ignorar.mutate({ id: s.id, ignorada: true })}
                    title="Não é um serviço (aluguel, por exemplo): sai dos totais e a busca não recria"
                  >
                    Não é assinatura
                  </Button>
                </SubscriptionRow>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Próximas cobranças" className="lg:w-80 lg:shrink-0">
          {proximas.length === 0 ? (
            <p className="text-body text-text-muted">Nada programado.</p>
          ) : (
            <ol className="space-y-3">
              {proximas.map((s) => (
                <li key={s.id} className="flex items-center gap-3">
                  <span className="flex w-11 shrink-0 flex-col items-center rounded-control bg-fill py-1 text-center leading-tight">
                    <span className="text-body font-bold tabular-nums">{s.proximaCobranca.slice(8)}</span>
                    <span className="text-caption text-text-muted">{mesCurto(s.proximaCobranca)}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-semibold">{s.descricao}</p>
                    <p className={`text-caption ${s.diasAteProxima < 0 ? 'text-negative' : 'text-text-muted'}`}>
                      {quandoCobra(s.diasAteProxima, s.proximaCobranca)}
                    </p>
                  </div>
                  <span className="text-body font-semibold">{m(s.valor)}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      {pausadas.length > 0 && (
        <Card title="Pausadas" subtitle="Não entram nos totais nem recebem as cobranças novas.">
          <ul className="-mx-5 divide-y divide-border sm:-mx-6">
            {pausadas.map((s) => (
              <SubscriptionRow key={s.id} s={s} money={money} apagada>
                <Button variant="ghost" size="sm" disabled={busy} onClick={() => setAtivo(s, true)}>
                  Reativar
                </Button>
                <Button variant="danger-quiet" size="sm" onClick={() => setAcao({ tipo: 'excluir', s })}>
                  Excluir
                </Button>
              </SubscriptionRow>
            ))}
          </ul>
        </Card>
      )}

      {ignoradas.length > 0 && (
        <Card title="Não são assinaturas" subtitle="Cobranças que se repetem, mas você disse que não são serviços. A busca não as recria.">
          <ul className="-mx-5 divide-y divide-border sm:-mx-6">
            {ignoradas.map((s) => (
              <SubscriptionRow key={s.id} s={s} money={money} apagada>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => ignorar.mutate({ id: s.id, ignorada: false })}
                >
                  É assinatura, sim
                </Button>
              </SubscriptionRow>
            ))}
          </ul>
        </Card>
      )}

      <ConfirmDialog
        open={acao !== null}
        title="Excluir assinatura?"
        pending={excluir.isPending}
        error={excluir.error}
        onClose={() => {
          setAcao(null)
          excluir.reset()
        }}
        onConfirm={() => acao && excluir.mutate({ id: acao.s.id }, { onSuccess: () => setAcao(null) })}
      >
        {acao && (
          <>
            <strong className="text-text">{acao.s.descricao}</strong> sai da lista. As cobranças já lançadas continuam no extrato.
          </>
        )}
      </ConfirmDialog>
    </>
  )
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const mesCurto = (iso: string) => MESES[Number(iso.slice(5, 7)) - 1]

function SubscriptionRow({
  s,
  money,
  apagada = false,
  children,
}: {
  s: Subscription
  money: MoneyFx
  apagada?: boolean
  children: React.ReactNode
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 sm:px-6">
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-control bg-fill text-title text-text-muted ${apagada ? 'opacity-60' : ''}`}
        aria-hidden
      >
        {s.categoryIcone ?? <IconRepeat className="size-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-body font-semibold ${apagada ? 'text-text-muted' : ''}`}>{s.descricao}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-text-muted">
          <span className="truncate" title={s.pagamentos > 0 ? `${formatMoney(money.value(s.totalPago), money.currency)} pagos até hoje` : undefined}>
            {s.accountNome}
            {s.ativo && ` · próxima ${formatDayMonth(s.proximaCobranca)}`}
            {s.pagamentos > 0 && ` · ${s.pagamentos} ${s.pagamentos === 1 ? 'cobrança' : 'cobranças'}`}
          </span>
          {s.periodicidade === 'ANUAL' && <Badge tone="info">Anual</Badge>}
          {s.detectada && <Badge tone="brand">detectada</Badge>}
        </div>
      </div>
      <div className="text-right">
        <p className={`text-body font-semibold ${apagada ? 'text-text-muted' : ''}`}>
          <Money value={money.value(s.valor)} currency={money.currency} />
        </p>
        <p className="text-caption text-text-muted">{s.periodicidade === 'ANUAL' ? 'por ano' : 'por mês'}</p>
      </div>
      <div className="flex w-full justify-end gap-1 sm:w-auto">{children}</div>
    </li>
  )
}

function NewSubscriptionForm({ onDone }: { onDone: () => void }) {
  const { accounts, moeda, scope } = useScope()
  const tree = useCategoryTree()
  const contas = accounts.filter((a) => a.moeda === moeda)
  const inicial = scope.kind === 'account' ? scope.id : (contas.find((a) => a.tipo === 'CARTAO') ?? contas[0])?.id
  const assinaturas = tree.data?.flatMap((g) => [g, ...g.subcategorias]).find((c) => c.nome === 'Assinaturas' && c.tipo === 'DESPESA')
  const [conta, setConta] = useState<number | ''>(inicial ?? '')
  const [categoria, setCategoria] = useState<number | ''>('')
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [periodicidade, setPeriodicidade] = useState<Periodicidade>('MENSAL')
  const [data, setData] = useState(todayIso)
  const criar = useApiMutation<object>('POST', () => '/subscriptions')
  const v = parseMoney(valor)
  const cat = categoria === '' ? (assinaturas?.id ?? '') : categoria

  return (
    <DialogForm
      submitLabel="Salvar"
      pending={criar.isPending}
      error={criar.error ?? (valor && v === null ? new Error('Valor inválido.') : null)}
      onCancel={onDone}
      onSubmit={() => {
        if (v === null || conta === '' || cat === '') return
        criar.mutate(
          { accountId: conta, categoryId: cat, descricao: descricao.trim(), valor: v, periodicidade, proximaCobranca: data },
          { onSuccess: onDone },
        )
      }}
    >
      <Field label="Serviço">
        <TextInput required maxLength={255} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Netflix" />
      </Field>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Valor">
          <TextInput required inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="55,90" />
        </Field>
        <Segmented<Periodicidade>
          label="Periodicidade"
          value={periodicidade}
          onChange={setPeriodicidade}
          options={[
            { value: 'MENSAL', label: 'Mensal' },
            { value: 'ANUAL', label: 'Anual' },
          ]}
        />
      </div>
      <Field label="Próxima cobrança" hint="O dia desta data vira o dia de cobrança de todo mês.">
        <TextInput required type="date" value={data} onChange={(e) => setData(e.target.value)} />
      </Field>
      <AccountSelect accounts={contas.length ? contas : accounts} value={conta} onChange={setConta} label="Cobrada em" />
      {tree.data && <CategoryPicker tree={tree.data} tipo="DESPESA" value={cat} onChange={setCategoria} />}
    </DialogForm>
  )
}
