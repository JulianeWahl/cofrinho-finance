import { useState } from 'react'

import { CategoryTile } from '../components/CategoryTile'
import { useApiMutation, useCategoryTree, useSubscriptions } from '../api/hooks'
import type { DetectResult, Moeda, Periodicidade, Subscription } from '../api/types'
import { useScope } from '../app/scope'
import { AccountSelect, CategoryPicker, ConfirmDialog, Dialog, DialogForm, Field, TextInput } from '../components/forms'
import { IconCheck, IconPlus, IconRepeat, IconSearch, IconCalendar, IconCoins } from '../components/icons'
import { Badge, Button, Card, Faixa, EmptyState, ErrorState, Money, MoneyList, PageHeader, QueryState, Segmented, Skeleton, Stat, useToast } from '../components/ui'
import { somaPorMoeda, useConversor, useMoney } from '../lib/fx'
import { quandoCobra, resultadoDaBusca } from '../lib/assinaturas'
import { formatDayMonth, formatMoney, parseMoney } from '../lib/money'
import { todayIso } from '../lib/month'
import { ConvertedNote, NoAccounts, ScopeGate, useScopeMatch } from './common'
import { erroDoCampo } from '../api/client'
import { contagem, erroData, erroValor, LIMITES, limitesDeData, temErro } from '../lib/limites'

export function SubscriptionsPage() {
  const [novo, setNovo] = useState(false)
  const toast = useToast()
  const detectar = useApiMutation<void, DetectResult>('POST', () => '/subscriptions/detect')
  // o resultado vai num aviso que se anuncia sozinho (aria-live) e some, em vez de um banner parado
  const procurar = () =>
    detectar.mutate(undefined, {
      onSuccess: (r) => toast(resultadoDaBusca(r)),
      onError: (e) =>
        toast({
          tone: 'error',
          title: 'Não deu para procurar agora',
          description: e instanceof Error && e.message ? e.message : 'Tente de novo em instantes.',
        }),
    })
  return (
    <>
      <PageHeader
        title="Assinaturas"
        subtitle="Serviços que cobram todo mês (ou todo ano)."
        actions={
          <Button variant="primary" icon={IconPlus} onClick={() => setNovo(true)}>
            Nova assinatura
          </Button>
        }
      />
      <ScopeGate empty={<NoAccounts />}>
        <SubscriptionsContent onProcurar={procurar} procurando={detectar.isPending} />
      </ScopeGate>
      <Dialog open={novo} title="Nova assinatura" onClose={() => setNovo(false)}>
        <NewSubscriptionForm onDone={() => setNovo(false)} />
      </Dialog>
    </>
  )
}

type Acao = { tipo: 'excluir'; s: Subscription }

function SubscriptionsContent({ onProcurar, procurando }: { onProcurar: () => void; procurando: boolean }) {
  const { display, moedasDoEscopo } = useScope()
  const list = useSubscriptions()
  const match = useScopeMatch()
  const conv = useConversor(display)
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
            <Faixa>
              {[0, 1, 2, 3].map((i) => (
                <Stat key={i} label="" value="" loading />
              ))}
            </Faixa>
            <Skeleton className="h-64 w-full rounded-card" />
          </div>
        }
      >
        {() => null}
      </QueryState>
    )
  }

  const itens = list.data.itens.filter(match)
  const m = (v: number, moeda: Moeda) => {
    const c = conv(v, moeda)
    return <Money value={c.value} currency={c.currency} original={c.original} />
  }
  const ativas = itens.filter((s) => s.ativo)
  const pausadas = itens.filter((s) => !s.ativo && !s.ignorada)
  const ignoradas = itens.filter((s) => s.ignorada)
  // cada moeda no seu total (ou tudo convertido, com "Tudo em")
  const mensal = somaPorMoeda(ativas.map((s) => ({ valor: s.valorMensal, moeda: s.moeda })), conv)
  const media = mensal.map(([moeda, v]): [Moeda, number] => {
    const n = ativas.filter((s) => conv(1, s.moeda).currency === moeda).length
    return [moeda, n ? v / n : 0]
  })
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
          cena="assinaturas"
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
      {display && <ConvertedNote moedas={moedasDoEscopo} para={display} />}
      <Faixa>
        <Stat icon={IconRepeat} label="Por mês" value={<MoneyList totais={mensal} />} hint="anuais contam ÷ 12" />
        <Stat
          icon={IconCalendar}
          label="Por ano"
          value={<MoneyList totais={mensal.map(([k, v]) => [k, v * 12])} />}
          hint="se nada mudar"
        />
        <Stat icon={IconCheck} label="Ativas" value={ativas.length} hint={pausadas.length ? `${pausadas.length} pausadas` : 'nenhuma pausada'} />
        <Stat icon={IconCoins} label="Média por serviço" value={ativas.length ? <MoneyList totais={media} /> : <span className="text-text-muted">Sem assinaturas</span>} hint="por mês" />
      </Faixa>

      {erro ? <ErrorState error={erro} /> : null}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <Card
          title="Ativas"
          subtitle="Ordenadas pela próxima cobrança."
          className="min-w-0 lg:flex-1"
          action={
            // procurar no extrato fica junto da lista que ele preenche (o cabeçalho tem uma ação só)
            <Button size="sm" icon={IconSearch} onClick={onProcurar} loading={procurando}>
              {procurando ? 'Procurando…' : 'Procurar no extrato'}
            </Button>
          }
        >
          {ativas.length === 0 ? (
            <p className="py-6 text-center text-body text-text-muted">Nenhuma assinatura ativa.</p>
          ) : (
            <ul className="-mx-5 divide-y divide-border sm:-mx-6">
              {ativas.map((s) => (
                <SubscriptionRow key={s.id} s={s}>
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
                  <span className="text-body font-semibold">{m(s.valor, s.moeda)}</span>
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
              <SubscriptionRow key={s.id} s={s} apagada>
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
        <Card title="Não são assinaturas" subtitle="Cobranças que se repetem, mas não são serviços (você marcou, ou são contas fixas como aluguel). A busca não as recria.">
          <ul className="-mx-5 divide-y divide-border sm:-mx-6">
            {ignoradas.map((s) => (
              <SubscriptionRow key={s.id} s={s} apagada>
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
  apagada = false,
  children,
}: {
  s: Subscription
  apagada?: boolean
  children: React.ReactNode
}) {
  const { display } = useScope()
  // cada assinatura na moeda da sua conta (ou convertida, com "Tudo em")
  const money = useMoney(s.moeda, display)
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 sm:px-6">
      <span className={apagada ? 'opacity-60' : undefined}>
        <CategoryTile icone={s.categoryIcone} />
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
  const erros = {
    descricao: erroDoCampo(criar.error, 'descricao'),
    valor: erroValor(valor) ?? erroDoCampo(criar.error, 'valor'),
    data: erroData(data) ?? erroDoCampo(criar.error, 'proximaCobranca'),
  }
  const cat = categoria === '' ? (assinaturas?.id ?? '') : categoria

  return (
    <DialogForm
      submitLabel="Salvar"
      pending={criar.isPending}
      error={criar.error}
      onCancel={onDone}
      onSubmit={() => {
        if (temErro(erros) || v === null || conta === '' || cat === '') return
        criar.mutate(
          { accountId: conta, categoryId: cat, descricao: descricao.trim(), valor: v, periodicidade, proximaCobranca: data },
          { onSuccess: onDone },
        )
      }}
    >
      <Field label="Serviço" error={erros.descricao} hint={contagem(descricao, LIMITES.descricao)}>
        <TextInput required maxLength={LIMITES.descricao} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Netflix" />
      </Field>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Valor" error={erros.valor}>
          <TextInput required inputMode="decimal" aria-invalid={!!erros.valor} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="55,90" />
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
      <Field label="Próxima cobrança" error={erros.data} hint="O dia desta data vira o dia de cobrança de todo mês.">
        <TextInput required type="date" {...limitesDeData()} aria-invalid={!!erros.data} value={data} onChange={(e) => setData(e.target.value)} />
      </Field>
      <AccountSelect accounts={contas.length ? contas : accounts} value={conta} onChange={setConta} label="Cobrada em" />
      {tree.data && <CategoryPicker tree={tree.data} tipo="DESPESA" value={cat} onChange={setCategoria} />}
    </DialogForm>
  )
}
