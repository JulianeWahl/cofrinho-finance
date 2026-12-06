import { useState } from 'react'

import { useApiMutation, useCategoryTree, useInstallments } from '../api/hooks'
import type { Installment } from '../api/types'
import { useScope } from '../app/scope'
import { AccountSelect, CategoryPicker, ConfirmDialog, Dialog, DialogForm, Field, TextInput } from '../components/forms'
import { Badge, Button, Card, Empty, EmptyState, ErrorMessage, PageHeader, ProgressBar, Segmented, Spinner, StatTile } from '../components/ui'
import { useMoney } from '../lib/fx'
import type { Money } from '../lib/fx'
import { formatDate, formatMoney, parseMoney } from '../lib/money'
import { monthLabel, todayIso } from '../lib/month'
import { usePersistentState } from '../lib/usePersistentState'
import { CurrencyNote, NoAccounts, ScopeGate, useScopeMatch } from './common'

type Aba = 'ATIVO' | 'FINALIZADO'

export function InstallmentsPage() {
  const [novo, setNovo] = useState(false)
  return (
    <>
      <PageHeader
        title="Parcelamentos"
        subtitle="Compras parceladas e quanto ainda falta."
        actions={
          <Button variant="primary" onClick={() => setNovo(true)}>
            + Compra parcelada
          </Button>
        }
      />
      <ScopeGate empty={<NoAccounts />}>
        <InstallmentsContent />
      </ScopeGate>
      <Dialog open={novo} title="Nova compra parcelada" onClose={() => setNovo(false)}>
        <NewInstallmentForm onDone={() => setNovo(false)} />
      </Dialog>
    </>
  )
}

function InstallmentsContent() {
  const { moeda, display } = useScope()
  const list = useInstallments()
  const match = useScopeMatch()
  const money = useMoney(moeda, display)
  const [aba, setAba] = usePersistentState<Aba>('cf.parcelas.aba', 'ATIVO')
  const [apagar, setApagar] = useState<Installment | null>(null)
  const excluir = useApiMutation<{ id: number }>('DELETE', (b) => `/installments/${b.id}`)

  if (list.error) return <ErrorMessage error={list.error} />
  if (list.isPending) return <Spinner />

  const itens = list.data.itens.filter(match)
  const ativos = itens.filter((i) => i.status === 'ATIVO')
  const mostrados = itens.filter((i) => i.status === aba)

  const restante = ativos.reduce((s, i) => s + i.valorRestante, 0)
  const porMes = ativos.reduce((s, i) => s + i.valorParcela, 0)
  const total = ativos.reduce((s, i) => s + i.valorTotal, 0)
  const pago = ativos.reduce((s, i) => s + i.valorPago, 0)
  const fim = ativos.reduce<string | null>((m, i) => (!m || i.ultimaParcela > m ? i.ultimaParcela : m), null)

  return (
    <>
      <CurrencyNote money={money} source={moeda} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Ainda falta pagar" value={money.format(restante)} hint={`${ativos.length} em andamento`} />
        <StatTile label="Por mês" value={money.format(porMes)} hint="soma das parcelas ativas" />
        <StatTile
          label="Já pago"
          value={total > 0 ? `${Math.round((pago / total) * 100)}%` : '—'}
          hint={total > 0 ? `${money.format(pago)} de ${money.format(total)}` : 'nada em andamento'}
        />
        <StatTile label="Livre de parcelas em" value={fim ? monthLabel(fim.slice(0, 7)) : '—'} hint={fim ? 'última parcela' : 'sem parcelas'} />
      </div>

      <Card
        title="Suas compras"
        action={
          <Segmented<Aba>
            label="Situação"
            value={aba}
            onChange={setAba}
            options={[
              { value: 'ATIVO', label: `Em andamento · ${ativos.length}` },
              { value: 'FINALIZADO', label: `Finalizados · ${itens.length - ativos.length}` },
            ]}
          />
        }
      >
        {itens.length === 0 ? (
          <EmptyState title="Nenhuma compra parcelada">
            Registre aqui a geladeira em 10× e o cofrinho lança cada parcela no mês certo — e avisa quando acaba.
          </EmptyState>
        ) : mostrados.length === 0 ? (
          <Empty>{aba === 'ATIVO' ? 'Nenhum parcelamento em andamento. 🎉' : 'Nenhum parcelamento terminou ainda.'}</Empty>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {mostrados.map((i) => (
              <InstallmentCard key={i.id} item={i} money={money} onDelete={() => setApagar(i)} />
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={apagar !== null}
        title="Excluir parcelamento?"
        pending={excluir.isPending}
        error={excluir.error}
        onClose={() => {
          setApagar(null)
          excluir.reset()
        }}
        onConfirm={() => apagar && excluir.mutate({ id: apagar.id }, { onSuccess: () => setApagar(null) })}
      >
        {apagar && (
          <>
            <strong className="text-ink">{apagar.descricao}</strong> e todas as {apagar.totalParcelas} parcelas (inclusive as já
            lançadas) somem do extrato e do saldo.
          </>
        )}
      </ConfirmDialog>
    </>
  )
}

function InstallmentCard({ item: i, money, onDelete }: { item: Installment; money: Money; onDelete: () => void }) {
  const pct = (i.parcelasPagas / i.totalParcelas) * 100
  const ativo = i.status === 'ATIVO'
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-surface-2/40 p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-lg" aria-hidden>
          {i.categoryIcone ?? '🛍️'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{i.descricao}</p>
          <p className="truncate text-xs text-muted">
            {i.accountNome} · comprado em {formatDate(i.dataCompra)}
          </p>
        </div>
        <Button variant="ghost" className="h-8 px-2.5 text-xs" onClick={onDelete} aria-label={`Excluir ${i.descricao}`}>
          Excluir
        </Button>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="font-bold tabular-nums">
            {i.parcelasPagas}/{i.totalParcelas} parcelas
          </span>
          <span className="text-xs text-muted tabular-nums">
            {i.totalParcelas}× de {money.format(i.valorParcela)}
          </span>
        </div>
        <ProgressBar value={pct} tone={ativo ? 'brand' : 'positive'} label={`Parcelas pagas de ${i.descricao}`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        {ativo ? (
          <>
            <span className="text-muted">
              Falta <strong className="text-ink tabular-nums">{money.format(i.valorRestante)}</strong>
            </span>
            <span className="text-muted">
              {i.proximaParcela ? `próxima ${formatDate(i.proximaParcela)} · ` : ''}termina {monthLabel(i.ultimaParcela.slice(0, 7))}
            </span>
          </>
        ) : (
          <>
            <Badge tone="positive">✓ Quitado</Badge>
            <span className="text-muted">
              {money.format(i.valorTotal)} · última em {formatDate(i.ultimaParcela)}
            </span>
          </>
        )}
      </div>
    </li>
  )
}

function NewInstallmentForm({ onDone }: { onDone: () => void }) {
  const { accounts, moeda, scope } = useScope()
  const tree = useCategoryTree()
  const contas = accounts.filter((a) => a.moeda === moeda)
  const inicial = scope.kind === 'account' ? scope.id : (contas.find((a) => a.tipo === 'CARTAO') ?? contas[0])?.id
  const [conta, setConta] = useState<number | ''>(inicial ?? '')
  const [categoria, setCategoria] = useState<number | ''>('')
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [parcelas, setParcelas] = useState('10')
  const [data, setData] = useState(todayIso)
  const criar = useApiMutation<object>('POST', () => '/installments')

  const total = parseMoney(valor)
  const n = Number(parcelas)
  const nOk = Number.isInteger(n) && n >= 2 && n <= 120
  const contaMoeda = accounts.find((a) => a.id === conta)?.moeda ?? moeda ?? 'BRL'
  const preview = total !== null && nOk ? `${n}× de ${formatMoney(Math.floor((total / n) * 100) / 100, contaMoeda)}` : null

  return (
    <DialogForm
      submitLabel="Lançar parcelas"
      pending={criar.isPending}
      error={criar.error ?? ((valor && total === null) || (parcelas && !nOk) ? new Error('Valor > 0 e de 2 a 120 parcelas.') : null)}
      onCancel={onDone}
      onSubmit={() => {
        if (total === null || !nOk || conta === '' || categoria === '') return
        criar.mutate(
          { accountId: conta, categoryId: categoria, descricao: descricao.trim(), valorTotal: total, parcelas: n, dataCompra: data },
          { onSuccess: onDone },
        )
      }}
    >
      <Field label="O que comprou">
        <TextInput required maxLength={255} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Geladeira" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor total">
          <TextInput required inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="3.600,00" />
        </Field>
        <Field label="Parcelas">
          <TextInput required inputMode="numeric" value={parcelas} onChange={(e) => setParcelas(e.target.value)} />
        </Field>
      </div>
      {preview && (
        <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm font-semibold text-brand-strong">
          {preview}
          <span className="font-normal"> · os centavos que sobram vão na última</span>
        </p>
      )}
      <AccountSelect accounts={contas.length ? contas : accounts} value={conta} onChange={setConta} label="Cartão ou conta" />
      {tree.data && <CategoryPicker tree={tree.data} tipo="DESPESA" value={categoria} onChange={setCategoria} />}
      <Field label="Data da compra" hint="A 1ª parcela cai nesta data; as outras, no mesmo dia dos meses seguintes.">
        <TextInput required type="date" value={data} onChange={(e) => setData(e.target.value)} />
      </Field>
    </DialogForm>
  )
}
