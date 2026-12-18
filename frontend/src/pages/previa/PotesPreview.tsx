import { CategoryTile } from '../../components/CategoryTile'
import { IconCalendar, IconPlus } from '../../components/icons'
import { Button, Card, Money, PageHeader, Progress } from '../../components/ui'
import { monthLabel } from '../../lib/month'
import { POTES, planoDoPote, type Pote } from '../../lib/previa/anaDemo'
import { PreviewBadge } from './PreviewBadge'

const pct0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

/** Cor do tile de cada pote de exemplo. */
const COR: Record<string, 'verde' | 'turquesa' | 'roxo'> = { reserva: 'verde', viagem: 'turquesa', notebook: 'roxo' }

/**
 * Prévia da tela Potes, com dados fictícios (lib/previa/anaDemo.ts): três potes com meta,
 * progresso, prazo e quanto guardar por mês. Nada aqui chama o backend nem salva.
 */
export function PotesPreview() {
  const porMoeda = (moeda: 'BRL' | 'EUR') => POTES.filter((p) => p.moeda === moeda)
  const somaGuardar = (moeda: 'BRL' | 'EUR') =>
    porMoeda(moeda).reduce((s, p) => {
      const plano = planoDoPote(p)
      return s + (plano.tipo === 'guardar' ? plano.porMes : 0)
    }, 0)
  return (
    <div className="space-y-4">
      <PageHeader
        title="Potes"
        subtitle="Separe o dinheiro por objetivo e veja quanto guardar por mês."
        actions={
          <Button variant="primary" icon={IconPlus} disabled title="Na prévia não dá para criar potes">
            Novo pote
          </Button>
        }
      />
      <PreviewBadge />

      <Card padding="sm">
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          <div>
            <dt className="text-caption text-text-muted">Guardado nos potes</dt>
            <dd className="text-h2 tabular-nums">
              <Money value={porMoeda('BRL').reduce((s, p) => s + p.guardado, 0)} currency="BRL" />
              <span className="mx-2 text-text-subtle">+</span>
              <Money value={porMoeda('EUR').reduce((s, p) => s + p.guardado, 0)} currency="EUR" />
            </dd>
          </div>
          <div>
            <dt className="text-caption text-text-muted">Para guardar por mês, somando os potes</dt>
            <dd className="text-h2 tabular-nums">
              <Money value={somaGuardar('BRL')} currency="BRL" />
              <span className="mx-2 text-text-subtle">+</span>
              <Money value={somaGuardar('EUR')} currency="EUR" />
            </dd>
          </div>
        </dl>
      </Card>

      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {POTES.map((p) => (
          <li key={p.id}>
            <PoteCard pote={p} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function PoteCard({ pote: p }: { pote: Pote }) {
  const progresso = (p.guardado / p.meta) * 100
  const plano = planoDoPote(p)
  return (
    <Card className="h-full">
      <div className="flex items-center gap-3">
        <CategoryTile icone={p.icone} cor={COR[p.id]} />
        <div className="min-w-0">
          <h2 className="truncate text-title">{p.nome}</h2>
          <p className="text-caption text-text-muted">{p.moeda === 'EUR' ? 'em euro' : 'em reais'}</p>
        </div>
      </div>

      <p className="mt-4 text-body text-text-muted">
        <Money value={p.guardado} currency={p.moeda} className="text-h2 text-text" /> de{' '}
        <Money value={p.meta} currency={p.moeda} />
      </p>
      <div className="mt-2 flex items-center gap-3">
        <div className="flex-1">
          <Progress value={progresso} tone={plano.tipo === 'completo' ? 'positive' : 'brand'} label={`${p.nome}: ${pct0.format(progresso)}% da meta`} />
        </div>
        <span className="text-caption font-semibold tabular-nums" aria-hidden>
          {pct0.format(progresso)}%
        </span>
      </div>

      <p className="mt-4 flex items-center gap-1.5 text-caption text-text-muted">
        <IconCalendar className="size-3.5" /> até {monthLabel(p.prazo)}
      </p>
      <div className="mt-3 rounded-control bg-surface-sunken px-3 py-2.5">
        {plano.tipo === 'guardar' && (
          <p className="text-body">
            Guarde <Money value={plano.porMes} currency={p.moeda} className="font-semibold" /> por mês
            <span className="block text-caption text-text-muted">
              faltam <Money value={plano.falta} currency={p.moeda} /> em {plano.meses} {plano.meses === 1 ? 'mês' : 'meses'}
            </span>
          </p>
        )}
        {plano.tipo === 'completo' && <p className="text-body font-semibold text-positive">Meta batida.</p>}
        {plano.tipo === 'atrasado' && (
          <p className="text-body">
            O prazo passou. Faltam <Money value={plano.falta} currency={p.moeda} className="font-semibold" />.
          </p>
        )}
      </div>
    </Card>
  )
}
