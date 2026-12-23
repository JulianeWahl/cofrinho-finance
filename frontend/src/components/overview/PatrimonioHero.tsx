import type { Account, Moeda } from '../../api/types'
import { useScope } from '../../app/scope'
import { descreverCotacao, useRates } from '../../lib/fx'
import { patrimonio, totalsByCurrency } from '../../lib/patrimonio'
import { HideValuesButton } from '../HideValuesButton'
import { Money } from '../ui'
import { VoceTambemTem } from './VoceTambemTem'

/** No celular num card; no computador solto, sem moldura: é o foco da tela. */
const MOLDURA = 'rounded-card border border-border bg-surface p-5 shadow-raised lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none'

const NOME_PLURAL: Record<Moeda, string> = { BRL: 'reais', EUR: 'euros', USD: 'dólares' }

/**
 * Patrimônio no topo da Visão geral: todas as contas (sem cartões). Sem conversão,
 * só a moeda da aba, grande; as outras moedas aparecem embaixo, discretas, com um
 * atalho para a aba delas. Com "Converter tudo" (Configurações), a soma convertida
 * pela cotação do app, dizendo qual cotação e o que entrou de cada moeda.
 * Não segue o filtro de conta: é o retrato do todo.
 */
export function PatrimonioHero({ accounts }: { accounts: Account[] }) {
  const { display, aba } = useScope()
  const rates = useRates()
  const totais = totalsByCurrency(accounts)
  if (totais.length === 0) return null

  const cabecalho = (
    <div className="flex items-center gap-1">
      <h2 id="patrimonio-titulo" className="text-title text-text-muted">
        Patrimônio
      </h2>
      <HideValuesButton size="sm" side="right" />
    </div>
  )

  if (display === null) {
    const daAba = totais.find(([m]) => m === aba) ?? totais[0]
    const outras = totais.filter(([m]) => m !== daAba[0])
    return (
      <section aria-labelledby="patrimonio-titulo" className={MOLDURA}>
        {cabecalho}
        <p className="mt-1 text-display tabular-nums lg:text-hero">
          <Money value={daAba[1]} currency={daAba[0]} />
        </p>
        <p className="mt-2 text-caption text-text-subtle">Soma das contas em {NOME_PLURAL[daAba[0]]}, sem os cartões.</p>
        <VoceTambemTem outras={outras} />
      </section>
    )
  }

  const p = patrimonio(totais, display, rates.data)
  return (
    <section aria-labelledby="patrimonio-titulo" className={MOLDURA}>
      {cabecalho}
      <p className="mt-1 text-display tabular-nums lg:text-hero">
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
