import type { Moeda } from '../../api/types'
import { useScope } from '../../app/scope'
import { Money } from '../ui'

const SIMBOLO: Record<Moeda, string> = { BRL: 'R$', EUR: '€', USD: 'US$' }

/**
 * "Você também tem € 8.398,48 · ver em €": as outras moedas, discretas, embaixo do
 * valor da aba. O atalho troca a aba (só para moedas que têm aba, ou seja, conta).
 */
export function VoceTambemTem({ outras, sufixo }: { outras: [Moeda, number][]; sufixo?: string }) {
  const { moedas, setAba } = useScope()
  if (outras.length === 0) return null
  return (
    <p className="mt-1 text-body text-text-muted">
      Você também tem{' '}
      {outras.map(([m, v], i) => (
        <span key={m}>
          {i > 0 && (i === outras.length - 1 ? ' e ' : ', ')}
          <Money value={v} currency={m} className="font-semibold text-text" />
          {sufixo && ` ${sufixo}`}
          {moedas.includes(m) && (
            <>
              {' · '}
              <button
                type="button"
                onClick={() => setAba(m)}
                className="hit-44 rounded-sm font-semibold text-brand-text underline-offset-2 hover:underline"
              >
                ver em {SIMBOLO[m]}
              </button>
            </>
          )}
        </span>
      ))}
    </p>
  )
}
