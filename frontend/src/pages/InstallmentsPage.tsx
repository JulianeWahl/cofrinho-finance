import { useState } from 'react'

import { CategoryTile } from '../components/CategoryTile'
import { useApiMutation, useCategoryTree, useInstallments } from '../api/hooks'
import type { Installment } from '../api/types'
import { useScope } from '../app/scope'
import { AccountSelect, CategoryPicker, ConfirmDialog, Dialog, DialogForm, Field, TextInput } from '../components/forms'
import { IconCalendar, IconCheck, IconInstallments, IconPlus, IconTrash, IconWallet } from '../components/icons'
import { Badge, Button, Card, Faixa, Empty, EmptyState, IconButton, Money, MoneyList, PageHeader, Progress, QueryState, Segmented, Skeleton, Stat } from '../components/ui'
import { somaPorMoeda, useConversor, useMoney } from '../lib/fx'
import { erroDoCampo } from '../api/client'
import { contagem, erroData, erroParcelas, erroValor, LIMITES, limitesDeData, temErro } from '../lib/limites'
import { formatDate, formatMoney, parseMoney } from '../lib/money'
import { monthLabel, todayIso } from '../lib/month'
import { usePersistentState } from '../lib/usePersistentState'
import { ConvertedNote, NoAccounts, ScopeGate, useScopeMatch } from './common'

type Aba = 'ATIVO' | 'FINALIZADO'

export function InstallmentsPage() {
  const [novo, setNovo] = useState(false)
  return (
    <>
      <PageHeader
        title="Parcelas"
        subtitle="Compras parceladas e quanto ainda falta."
        actions={
          <Button variant="primary" icon={IconPlus} onClick={() => setNovo(true)}>
            Compra parcelada
          </Button>
        }
      />
      <ScopeGate empty={<NoAccounts />}>
        <InstallmentsContent onNovo={() => setNovo(true)} />
      </ScopeGate>
      <Dialog open={novo} title="Nova compra parcelada" onClose={() => setNovo(false)}>
        <NewInstallmentForm onDone={() => setNovo(false)} />
      </Dialog>
    </>
  )
}

function InstallmentsContent({ onNovo }: { onNovo: () => void }) {
  const { display, moedasDoEscopo } = useScope()
  const list = useInstallments()
  const match = useScopeMatch()
  const [aba, setAba] = usePersistentState<Aba>('cf.parcelas.aba', 'ATIVO')
  const [apagar, setApagar] = useState<Installment | null>(null)
  const excluir = useApiMutation<{ id: number }>('DELETE', (b) => `/installments/${b.id}`)

  return (
    <>
      <QueryState query={list} loading={<CarregandoParcelas />}>
        {(data) => {
          const itens = data.itens.filter(match)
          return (
            <Conteudo
              itens={itens}
              aba={aba}
              setAba={setAba}
              onNovo={onNovo}
              onDelete={setApagar}
              moedaNota={display ? <ConvertedNote moedas={moedasDoEscopo} para={display} /> : null}
            />
          )
        }}
      </QueryState>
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
            <strong className="text-text">{apagar.descricao}</strong> e todas as {apagar.totalParcelas} parcelas (inclusive as já
            lançadas) somem do extrato e do saldo.
          </>
        )}
      </ConfirmDialog>
    </>
  )
}

function CarregandoParcelas() {
  return (
    <div className="space-y-5" aria-busy>
      <Faixa>
        {[0, 1, 2, 3].map((i) => (
          <Stat key={i} label="" value="" loading />
        ))}
      </Faixa>
      <Skeleton className="h-64 w-full rounded-card" />
    </div>
  )
}

function Conteudo({
  itens,
  aba,
  setAba,
  onNovo,
  onDelete,
  moedaNota,
}: {
  itens: Installment[]
  aba: Aba
  setAba: (a: Aba) => void
  onNovo: () => void
  onDelete: (i: Installment) => void
  moedaNota: React.ReactNode
}) {
  const { display } = useScope()
  const conv = useConversor(display)
  const emReais = useConversor('BRL')
  const soma = (campo: (i: Installment) => number) => somaPorMoeda(ativos.map((i) => ({ valor: campo(i), moeda: i.moeda })), conv)
  const ativos = itens.filter((i) => i.status === 'ATIVO')
  const mostrados = itens.filter((i) => i.status === aba)

  // cada moeda no seu total (ou tudo convertido, com "Tudo em")
  const restante = soma((i) => i.valorRestante)
  const porMes = soma((i) => i.valorParcela)
  const totalPorMoeda = soma((i) => i.valorTotal)
  const pagoPorMoeda = soma((i) => i.valorPago)
  // a porcentagem é uma proporção: pode passar tudo para reais só para calcular
  const total = ativos.reduce((s, i) => s + emReais(i.valorTotal, i.moeda).value, 0)
  const pago = ativos.reduce((s, i) => s + emReais(i.valorPago, i.moeda).value, 0)
  const fim = ativos.reduce<string | null>((m, i) => (!m || i.ultimaParcela > m ? i.ultimaParcela : m), null)

  return (
    <>
      {moedaNota}
      <Faixa>
        <Stat icon={IconWallet} label="Ainda falta pagar" value={<MoneyList totais={restante} />} hint={`${ativos.length} em andamento`} />
        <Stat icon={IconInstallments} label="Por mês" value={<MoneyList totais={porMes} />} hint="soma das parcelas ativas" />
        <Stat
          icon={IconCheck}
          label="Já pago"
          value={total > 0 ? `${Math.round((pago / total) * 100)}%` : <span className="text-text-muted">Nada a pagar</span>}
          hint={total > 0 ? <><MoneyList totais={pagoPorMoeda} /> de <MoneyList totais={totalPorMoeda} /></> : 'nada em andamento'}
          progress={total > 0 ? (pago / total) * 100 : undefined}
          progressLabel="Parte já paga das compras em andamento"
        />
        <Stat
          icon={IconCalendar}
          label="Livre de parcelas em"
          value={fim ? <span className="first-letter:uppercase">{monthLabel(fim.slice(0, 7))}</span> : <span className="text-text-muted">Já está livre</span>}
          hint={fim ? 'última parcela' : 'sem parcelas'}
        />
      </Faixa>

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
          <EmptyState
            cena="parcelas"
            title="Nenhuma compra parcelada"
            action={
              <Button variant="primary" icon={IconPlus} onClick={onNovo}>
                Compra parcelada
              </Button>
            }
          >
            Registre aqui a geladeira em 10× e o cofrinho lança cada parcela no mês certo. E avisa quando acaba.
          </EmptyState>
        ) : mostrados.length === 0 ? (
          <Empty>{aba === 'ATIVO' ? 'Nenhum parcelamento em andamento: tudo quitado.' : 'Nenhum parcelamento terminou ainda.'}</Empty>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {mostrados.map((i) => (
              <InstallmentCard key={i.id} item={i} onDelete={() => onDelete(i)} />
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}


function InstallmentCard({ item: i, onDelete }: { item: Installment; onDelete: () => void }) {
  const { display } = useScope()
  // cada compra na moeda da sua conta (ou convertida, com "Tudo em")
  const money = useMoney(i.moeda, display)
  const m = (v: number) => <Money value={money.value(v)} currency={money.currency} original={money.converted ? { value: v, currency: i.moeda } : undefined} />
  const pct = (i.parcelasPagas / i.totalParcelas) * 100
  const ativo = i.status === 'ATIVO'
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-card border border-border bg-surface-sunken p-4">
      <div className="flex items-start gap-3">
        <CategoryTile icone={i.categoryIcone} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{i.descricao}</p>
          <p className="truncate text-caption text-text-muted">
            {i.accountNome} · comprado em {formatDate(i.dataCompra)}
          </p>
        </div>
        <IconButton icon={IconTrash} label={`Excluir ${i.descricao}`} variant="danger-quiet" onClick={onDelete} />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-body">
          <span className="font-bold tabular-nums">
            {i.parcelasPagas}/{i.totalParcelas} parcelas
          </span>
          <span className="text-caption text-text-muted tabular-nums">
            {i.totalParcelas}× de {m(i.valorParcela)}
          </span>
        </div>
        <Progress value={pct} tone={ativo ? 'brand' : 'positive'} label={`${i.parcelasPagas} de ${i.totalParcelas} parcelas pagas de ${i.descricao}`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
        {ativo ? (
          <>
            <span className="text-text-muted">
              Falta <strong className="text-text">{m(i.valorRestante)}</strong>
            </span>
            <span className="text-text-muted">
              {i.proximaParcela ? `próxima ${formatDate(i.proximaParcela)} · ` : ''}termina {monthLabel(i.ultimaParcela.slice(0, 7))}
            </span>
          </>
        ) : (
          <>
            <Badge tone="positive" icon={IconCheck}>
              Quitado
            </Badge>
            <span className="text-text-muted">
              {m(i.valorTotal)} · última em {formatDate(i.ultimaParcela)}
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
  const erros = {
    descricao: erroDoCampo(criar.error, 'descricao'),
    valor: erroValor(valor) ?? erroDoCampo(criar.error, 'valorTotal'),
    parcelas: erroParcelas(parcelas) ?? erroDoCampo(criar.error, 'parcelas'),
    data: erroData(data) ?? erroDoCampo(criar.error, 'dataCompra'),
  }
  const nOk = parcelas !== '' && !erros.parcelas
  const contaMoeda = accounts.find((a) => a.id === conta)?.moeda ?? moeda ?? 'BRL'
  const preview = total !== null && nOk ? `${n}× de ${formatMoney(Math.floor((total / n) * 100) / 100, contaMoeda)}` : null

  return (
    <DialogForm
      submitLabel="Lançar parcelas"
      pending={criar.isPending}
      error={criar.error}
      onCancel={onDone}
      onSubmit={() => {
        if (temErro(erros) || total === null || !nOk || conta === '' || categoria === '') return
        criar.mutate(
          { accountId: conta, categoryId: categoria, descricao: descricao.trim(), valorTotal: total, parcelas: n, dataCompra: data },
          { onSuccess: onDone },
        )
      }}
    >
      <Field label="O que comprou" error={erros.descricao} hint={contagem(descricao, LIMITES.descricao)}>
        <TextInput required maxLength={LIMITES.descricao} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Geladeira" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor total" error={erros.valor}>
          <TextInput required inputMode="decimal" aria-invalid={!!erros.valor} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="3.600,00" />
        </Field>
        <Field label="Parcelas" error={erros.parcelas}>
          <TextInput required inputMode="numeric" maxLength={2} aria-invalid={!!erros.parcelas} value={parcelas} onChange={(e) => setParcelas(e.target.value)} />
        </Field>
      </div>
      {preview && (
        <p className="rounded-control bg-brand-soft px-3 py-2 text-body font-semibold text-brand-text">
          {preview}
          <span className="font-normal"> · os centavos que sobram vão na última</span>
        </p>
      )}
      <AccountSelect accounts={contas.length ? contas : accounts} value={conta} onChange={setConta} label="Cartão ou conta" />
      {tree.data && <CategoryPicker tree={tree.data} tipo="DESPESA" value={categoria} onChange={setCategoria} />}
      <Field label="Data da compra" error={erros.data} hint="A 1ª parcela cai nesta data; as outras, no mesmo dia dos meses seguintes.">
        <TextInput required type="date" {...limitesDeData()} aria-invalid={!!erros.data} value={data} onChange={(e) => setData(e.target.value)} />
      </Field>
    </DialogForm>
  )
}
