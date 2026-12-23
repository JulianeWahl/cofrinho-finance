import type { Account } from '../../api/types'
import { useScope } from '../../app/scope'
import { descreverCotacao, useRates } from '../../lib/fx'
import { patrimonio, totalsByCurrency } from '../../lib/patrimonio'
import { HideValuesButton } from '../HideValuesButton'
import { Money } from '../ui'

/**
 * Patrimônio no topo da Visão geral: todas as contas (sem cartões). Com moedas
 * separadas, uma linha por moeda, sem conversão; com "Tudo em", a soma convertida
 * pela cotação do app, dizendo qual cotação e o que entrou de cada moeda.
 * Não segue o filtro de conta: é o retrato do todo.
 */
export function PatrimonioHero({ accounts }: { accounts: Account[] }) {
  const { display } = useScope()
  const rates = useRates()
  const totais = totalsByCurrency(accounts)
  if (totais.length === 0) return null

  const cabecalho = (
    <div className="flex items-center gap-1">
      <h2 id="patrimonio-titulo" className="text-body font-semibold text-text-muted">
        Patrimônio
      </h2>
      <HideValuesButton size="sm" side="right" />
    </div>
  )

  if (display === null) {
    return (
      <section aria-labelledby="patrimonio-titulo" className="rounded-card border border-border bg-surface p-5 shadow-raised sm:p-6">
        {cabecalho}
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-h1 sm:text-display">
          {totais.map(([m, v], i) => (
            <span key={m} className="inline-flex items-baseline gap-3">
              {i > 0 && (
                <span aria-hidden className="text-title text-text-subtle">
                  ·
                </span>
              )}
              <Money value={v} currency={m} />
            </span>
          ))}
        </p>
        <p className="mt-2 text-caption text-text-subtle">
          Soma das contas, sem os cartões. {totais.length > 1 ? 'Cada moeda separada, sem conversão.' : ''}
        </p>
      </section>
    )
  }

  const p = patrimonio(totais, display, rates.data)
  return (
    <section aria-labelledby="patrimonio-titulo" className="rounded-card border border-border bg-surface p-5 shadow-raised sm:p-6">
      {cabecalho}
      <p className="mt-1 text-display sm:text-hero">
        <Money value={p.total} currency={p.moeda} />
      </p>
      {p.inclui.length > 0 && (
        <p className="mt-1 text-body text-text-muted">
          inclui{' '}
          {p.inclui.map(([m, v], i) => (
            <span key={m}>
              {i > 0 && (i === p.inclui.length - 1 ? ' e ' : ', ')}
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
      <p className="mt-2 text-caption text-text-subtle">
        Soma das contas, sem os cartões.
        {p.inclui.length > 0 && ` Convertido pela ${descreverCotacao(rates.data?.fonte, rates.data?.date)}, só para exibição.`}
      </p>
    </section>
  )
}
