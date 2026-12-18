import type { Account } from '../../api/types'
import { useScope } from '../../app/scope'
import { useRates } from '../../lib/fx'
import { patrimonio, totalsByCurrency } from '../../lib/patrimonio'
import { HideValuesButton } from '../HideValuesButton'
import { Money } from '../ui'

/**
 * Patrimônio no topo da Visão geral: todas as contas (sem cartões) somadas na moeda
 * escolhida para exibir, com as outras moedas que entraram na soma logo abaixo.
 * Não segue o filtro de conta: é o retrato do todo.
 */
export function PatrimonioHero({ accounts }: { accounts: Account[] }) {
  const { display } = useScope()
  const rates = useRates()
  const totais = totalsByCurrency(accounts)
  if (totais.length === 0) return null
  const p = patrimonio(totais, display, rates.data)

  return (
    <section aria-labelledby="patrimonio-titulo" className="rounded-card border border-border bg-surface p-5 shadow-raised sm:p-6">
      <div className="flex items-center gap-1">
        <h2 id="patrimonio-titulo" className="text-body font-semibold text-text-muted">
          Patrimônio
        </h2>
        <HideValuesButton size="sm" side="right" />
      </div>
      <p className="mt-1 text-display sm:text-hero">
        <Money value={p.total} currency={p.moeda} />
      </p>
      {p.inclui.length > 0 && (
        <p className="mt-1 text-body text-text-muted">
          inclui{' '}
          {p.inclui.map(([m, v], i) => (
            <span key={m}>
              {i > 0 && ' e '}
              <Money value={v} currency={m} className="font-semibold text-text" />
            </span>
          ))}
        </p>
      )}
      {p.semCotacao.length > 0 && (
        <p className="mt-1 text-body text-text-muted">
          Fora da soma, sem cotação hoje:{' '}
          {p.semCotacao.map(([m, v], i) => (
            <span key={m}>
              {i > 0 && ' e '}
              <Money value={v} currency={m} className="font-semibold text-text" />
            </span>
          ))}
        </p>
      )}
      <p className="mt-2 text-caption text-text-subtle">Soma das contas, sem os cartões.</p>
    </section>
  )
}
