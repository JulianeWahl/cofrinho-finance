import { useState } from 'react'

import { useApiMutation, useMovimentosDoPote, usePotes } from '../api/hooks'
import type { Moeda, MovimentoPote, Pote } from '../api/types'
import { CategoryTile } from '../components/CategoryTile'
import { chaveDoIcone, type CorTile } from '../components/categoryIcons'
import { IconArrowIn, IconArrowOut, IconBot, IconCalendar, IconChevronDown, IconPencil, IconPlus, IconTrash } from '../components/icons'
import { MovimentoForm } from '../components/potes/MovimentoForm'
import { PoteForm } from '../components/potes/PoteForm'
import {
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  IconButton,
  Money,
  MoneyList,
  PageHeader,
  Progress,
  QueryState,
  Skeleton,
} from '../components/ui'
import { useScope } from '../app/scope'
import { VoceTambemTem } from '../components/overview/VoceTambemTem'
import { somaPorMoeda, useConversor } from '../lib/fx'
import { formatDate } from '../lib/money'
import { monthLabel } from '../lib/month'
import { href } from '../lib/router'

const pct0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

type Janela =
  | { tipo: 'novo'; reserva: boolean }
  | { tipo: 'editar'; pote: Pote }
  | { tipo: 'mover'; pote: Pote; acao: 'guardar' | 'retirar' }
  | { tipo: 'excluir'; pote: Pote }

/** Potes: dinheiro separado por objetivo, com meta, prazo e quanto guardar por mês. */
export function PotesPage() {
  const potes = usePotes()
  const [janela, setJanela] = useState<Janela | null>(null)
  const fechar = () => setJanela(null)
  const excluir = useApiMutation<{ id: number }>('DELETE', (b) => `/potes/${b.id}`, { salvo: 'Pote excluído.' })
  const { display, aba, moedas } = useScope()
  // uma moeda por vez: os potes da aba. Pote numa moeda sem conta (sem aba) aparece sempre, para não sumir.
  const daTela = (p: Pote) => display !== null || p.moeda === aba || !moedas.includes(p.moeda)

  return (
    <div className="space-y-4">
      <PageHeader
        title="Potes"
        subtitle="Separe o dinheiro por objetivo e veja quanto guardar por mês."
        actions={
          <Button variant="primary" icon={IconPlus} onClick={() => setJanela({ tipo: 'novo', reserva: false })}>
            Novo pote
          </Button>
        }
      />
      <QueryState
        query={potes}
        loading={<Carregando />}
        isEmpty={(l) => l.length === 0}
        empty={
          <Card>
            <EmptyState
              cena="cofrinho"
              title="Nenhum pote ainda"
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="primary" icon={IconPlus} onClick={() => setJanela({ tipo: 'novo', reserva: false })}>
                    Criar pote
                  </Button>
                  <Button onClick={() => setJanela({ tipo: 'novo', reserva: true })}>Acompanhar a reserva</Button>
                </div>
              }
            >
              Uma viagem, um notebook, a entrada do apartamento: dê uma meta e um prazo e o cofrinho diz quanto guardar por
              mês. O dinheiro continua na conta; o pote só separa quanto é de cada objetivo.
            </EmptyState>
          </Card>
        }
      >
        {(todos) => {
          const lista = todos.filter(daTela)
          const outras = (['BRL', 'EUR', 'USD'] as Moeda[])
            .filter((m) => !lista.some((p) => p.moeda === m))
            .flatMap((m) => {
              const doMoeda = todos.filter((p) => p.moeda === m)
              return doMoeda.length > 0 ? [[m, doMoeda.reduce((s, p) => s + p.guardado, 0)] as [Moeda, number]] : []
            })
          return (
          <>
            <Resumo potes={lista} />
            {outras.length > 0 && <VoceTambemTem outras={outras} sufixo="em potes" />}
            {!lista.some((p) => p.tipo === 'RESERVA') && (
              <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-body text-text-muted">
                  Quer ver a reserva de emergência aqui também? O pote Reserva acompanha o que você marcou como reserva no
                  Patrimônio.
                </p>
                <Button size="sm" onClick={() => setJanela({ tipo: 'novo', reserva: true })}>
                  Criar pote Reserva
                </Button>
              </Card>
            )}
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {lista.length === 0 && (
                <li className="rounded-card border border-dashed border-border p-6 text-center text-body text-text-muted md:col-span-2 xl:col-span-3">
                  Nenhum pote nesta moeda.
                </li>
              )}
              {lista.map((p) => (
                <li key={p.id}>
                  <PoteCard
                    pote={p}
                    onMover={(acao) => setJanela({ tipo: 'mover', pote: p, acao })}
                    onEditar={() => setJanela({ tipo: 'editar', pote: p })}
                    onExcluir={() => setJanela({ tipo: 'excluir', pote: p })}
                  />
                </li>
              ))}
            </ul>
          </>
          )
        }}
      </QueryState>

      <Dialog open={janela?.tipo === 'novo'} title={janela?.tipo === 'novo' && janela.reserva ? 'Pote Reserva' : 'Novo pote'} onClose={fechar} size="lg">
        {janela?.tipo === 'novo' && <PoteForm reserva={janela.reserva} onDone={fechar} onCancel={fechar} />}
      </Dialog>
      <Dialog open={janela?.tipo === 'editar'} title="Editar pote" onClose={fechar} size="lg">
        {janela?.tipo === 'editar' && <PoteForm pote={janela.pote} onDone={fechar} onCancel={fechar} />}
      </Dialog>
      <Dialog open={janela?.tipo === 'mover'} title={janela?.tipo === 'mover' ? janela.pote.nome : ''} onClose={fechar}>
        {janela?.tipo === 'mover' && <MovimentoForm pote={janela.pote} acao={janela.acao} onDone={fechar} onCancel={fechar} />}
      </Dialog>
      <ConfirmDialog
        open={janela?.tipo === 'excluir'}
        title={janela?.tipo === 'excluir' ? `Excluir ${janela.pote.nome}?` : ''}
        pending={excluir.isPending}
        error={excluir.error}
        onClose={() => {
          excluir.reset()
          fechar()
        }}
        onConfirm={() => janela?.tipo === 'excluir' && excluir.mutate({ id: janela.pote.id }, { onSuccess: fechar })}
      >
        {janela?.tipo === 'excluir' && janela.pote.tipo === 'RESERVA'
          ? 'O pote sai desta tela. A reserva de emergência continua no Patrimônio.'
          : 'O pote e o histórico dele somem. O dinheiro das contas não muda.'}
      </ConfirmDialog>
    </div>
  )
}

function Carregando() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando os potes">
      <Card padding="sm">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-2 h-8 w-48" />
      </Card>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <Skeleton className="h-10 w-40" />
            <Skeleton className="mt-4 h-8 w-32" />
            <Skeleton className="mt-3 h-2 w-full" />
          </Card>
        ))}
      </div>
    </div>
  )
}

/**
 * Somas por moeda: o que já está guardado e quanto guardar por mês para cumprir os prazos.
 * Moedas nunca se misturam; com "Tudo em", tudo convertido pela cotação do app.
 */
function Resumo({ potes }: { potes: Pote[] }) {
  const { display } = useScope()
  const conv = useConversor(display)
  const guardado = somaPorMoeda(potes.map((p) => ({ valor: p.guardado, moeda: p.moeda })), conv)
  const porMes = somaPorMoeda(
    potes.filter((p) => p.situacao === 'GUARDAR' && (p.porMes ?? 0) > 0).map((p) => ({ valor: p.porMes ?? 0, moeda: p.moeda })),
    conv,
  )
  return (
    <Card padding="sm">
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        <div>
          <dt className="text-caption text-text-muted">Guardado nos potes</dt>
          <dd className="text-h2 tabular-nums">
            <MoneyList totais={guardado} />
          </dd>
        </div>
        <div>
          <dt className="text-caption text-text-muted">Para guardar por mês, somando os potes</dt>
          <dd className="text-h2 tabular-nums">
            {porMes.length > 0 ? <MoneyList totais={porMes} /> : <span className="text-text-muted">nada com prazo</span>}
          </dd>
        </div>
      </dl>
      {display && potes.some((p) => p.moeda !== display) && (
        <p className="mt-2 text-caption text-text-muted">Somas em {display}, convertidas pela cotação do app. Cada pote continua na sua moeda.</p>
      )}
    </Card>
  )
}

function PoteCard({
  pote: p,
  onMover,
  onEditar,
  onExcluir,
}: {
  pote: Pote
  onMover: (acao: 'guardar' | 'retirar') => void
  onEditar: () => void
  onExcluir: () => void
}) {
  const [historico, setHistorico] = useState(false)
  const reserva = p.tipo === 'RESERVA'
  const pct = p.percentual ?? 0
  return (
    <Card className="flex h-full flex-col">
      <div className="flex items-center gap-3">
        <CategoryTile icone={chaveDoIcone(p.icone)} cor={p.cor as CorTile | null} />
        <div className="min-w-0 flex-1">
          <h2 className="text-title break-words">{p.nome}</h2>
          <p className="text-caption text-text-muted">
            {reserva ? 'acompanha o Patrimônio' : p.moeda === 'EUR' ? 'em euro' : p.moeda === 'USD' ? 'em dólar' : 'em reais'}
          </p>
        </div>
        <IconButton icon={IconPencil} size="sm" label={`Editar ${p.nome}`} onClick={onEditar} />
        <IconButton icon={IconTrash} size="sm" variant="danger-quiet" label={`Excluir ${p.nome}`} onClick={onExcluir} />
      </div>

      <p className="mt-4 text-body text-text-muted">
        <Money value={p.guardado} currency={p.moeda} className="text-h2 text-text" />
        {p.meta != null && (
          <>
            {' '}
            de <Money value={p.meta} currency={p.moeda} />
          </>
        )}
      </p>
      {p.meta != null && (
        <div className="mt-2 flex items-center gap-3">
          <div className="flex-1">
            <Progress value={pct} tone={p.situacao === 'COMPLETO' ? 'positive' : 'brand'} label={`${p.nome}: ${pct0.format(pct)}% da meta`} />
          </div>
          <span className="text-caption font-semibold tabular-nums" aria-hidden>
            {pct0.format(pct)}%
          </span>
        </div>
      )}

      {p.prazo && (
        <p className="mt-4 flex items-center gap-1.5 text-caption text-text-muted">
          <IconCalendar className="size-3.5" /> até {monthLabel(p.prazo)}
        </p>
      )}
      <div className="mt-3 rounded-control bg-surface-sunken px-3 py-2.5">
        <Plano pote={p} />
      </div>

      <div className="mt-auto pt-4">
        {reserva ? (
          <ButtonLink size="sm" href={href('/patrimonio')}>
            Ver no Patrimônio
          </ButtonLink>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="primary" icon={IconArrowIn} onClick={() => onMover('guardar')}>
                Guardar
              </Button>
              <Button size="sm" icon={IconArrowOut} onClick={() => onMover('retirar')} disabled={p.guardado <= 0}>
                Retirar
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto"
                aria-expanded={historico}
                onClick={() => setHistorico((h) => !h)}
              >
                Histórico
                <IconChevronDown className={`size-4 transition-transform ${historico ? 'rotate-180' : ''}`} />
              </Button>
            </div>
            {historico && <Historico pote={p} />}
          </>
        )}
      </div>
    </Card>
  )
}

function Plano({ pote: p }: { pote: Pote }) {
  const falta = p.falta ?? 0
  switch (p.situacao) {
    case 'COMPLETO':
      return <p className="text-body font-semibold text-positive">Meta batida.</p>
    case 'GUARDAR':
      return (
        <p className="text-body">
          Guarde <Money value={p.porMes ?? 0} currency={p.moeda} className="font-semibold" /> por mês
          <span className="block text-caption text-text-muted">
            faltam <Money value={falta} currency={p.moeda} /> em {p.meses} {p.meses === 1 ? 'mês' : 'meses'}
          </span>
        </p>
      )
    case 'ATRASADO':
      return (
        <p className="text-body">
          O prazo passou. Faltam <Money value={falta} currency={p.moeda} className="font-semibold" />.
        </p>
      )
    case 'SEM_PRAZO':
      return (
        <p className="text-body">
          Faltam <Money value={falta} currency={p.moeda} className="font-semibold" />.
          <span className="block text-caption text-text-muted">Com um prazo, o cofrinho diz quanto guardar por mês.</span>
        </p>
      )
    case 'SEM_META':
      return (
        <p className="text-body text-text-muted">
          {p.tipo === 'RESERVA'
            ? 'Ainda sem meta: falta o gasto médio de pelo menos um mês completo.'
            : 'Sem meta definida.'}
        </p>
      )
  }
}

function Historico({ pote }: { pote: Pote }) {
  const movs = useMovimentosDoPote(pote.id, true)
  const desfazer = useApiMutation<{ id: number }>('DELETE', (b) => `/potes/${pote.id}/movimentos/${b.id}`, {
    salvo: 'Movimento apagado.',
  })
  return (
    <div className="mt-3 border-t border-border pt-3">
      <QueryState
        query={movs}
        loading={<Skeleton className="h-16 w-full" />}
        isEmpty={(l) => l.length === 0}
        empty={<p className="text-caption text-text-muted">Nada guardado ainda.</p>}
      >
        {(lista) => (
          <ul className="divide-y divide-border">
            {lista.slice(0, 8).map((m) => (
              <Linha key={m.id} m={m} moeda={pote.moeda} pending={desfazer.isPending} onApagar={() => desfazer.mutate({ id: m.id })} />
            ))}
          </ul>
        )}
      </QueryState>
    </div>
  )
}

function Linha({ m, moeda, pending, onApagar }: { m: MovimentoPote; moeda: string; pending: boolean; onApagar: () => void }) {
  return (
    <li className="flex items-center gap-2 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-body">{m.descricao ?? (m.valor > 0 ? 'Guardado' : 'Retirado')}</p>
        <p className="flex items-center gap-1 text-caption text-text-muted">
          {formatDate(m.data)}
          {m.origem === 'TELEGRAM' && (
            <>
              <IconBot className="size-3.5" aria-hidden /> pelo bot
            </>
          )}
        </p>
      </div>
      <Money value={m.valor} currency={moeda} sign="always" tone />
      <IconButton icon={IconTrash} size="sm" variant="danger-quiet" label="Apagar este movimento" disabled={pending} onClick={onApagar} />
    </li>
  )
}
