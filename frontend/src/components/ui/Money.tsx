import { formatMoney, formatMoneyCompact, maskedMoney, withSign } from '../../lib/money'
import type { SignMode } from '../../lib/money'
import { useValuesHidden } from '../../lib/privacy'
import { Tooltip } from './Tooltip'

/**
 * Valor em dinheiro, sempre do mesmo jeito: Intl pt-BR, algarismos tabulares,
 * sem quebra de linha, sinal "−" de verdade.
 *
 * - `sign`: "auto" (só negativo leva sinal), "always" (+/−: entradas e saídas) ou "never".
 * - `tone`: pinta entrada de verde e saída de vermelho. Cor nunca vem sozinha: com
 *   tone ligado o sinal é sempre mostrado.
 * - Com "esconder valores" ligado, mostra "R$ ••••" (e o leitor de tela ouve "valor oculto").
 * - `format`: para valores convertidos (ex.: money.format do useMoney); recebe o
 *   valor SEM sinal. Sem ele, usa `currency`.
 * - `original`: valor convertido mostra o original numa dica ("era € 100,00") e o leitor
 *   de tela ouve os dois.
 */
export function Money({
  value,
  currency,
  format,
  compact = false,
  sign = 'auto',
  tone = false,
  className = '',
  original,
}: {
  value: number
  currency?: string
  format?: (abs: number) => string
  compact?: boolean
  sign?: SignMode
  tone?: boolean
  className?: string
  original?: { value: number; currency: string }
}) {
  const [ocultos] = useValuesHidden()
  if (ocultos) {
    return (
      <span className={`whitespace-nowrap tabular-nums ${className}`}>
        <span aria-hidden>{format ? format(0) : maskedMoney(currency ?? 'BRL')}</span>
        <span className="sr-only">valor oculto</span>
      </span>
    )
  }
  const abs = Math.abs(value)
  const texto = format
    ? format(abs)
    : compact
      ? formatMoneyCompact(abs, currency ?? 'BRL')
      : formatMoney(abs, currency ?? 'BRL')
  const modo: SignMode = tone && sign !== 'always' ? 'always' : sign
  const cor = tone ? (value > 0 ? 'text-positive' : value < 0 ? 'text-negative' : '') : ''
  const el = <span className={`whitespace-nowrap tabular-nums ${cor} ${className}`}>{withSign(texto, value, modo)}</span>
  if (!original || original.currency === (currency ?? 'BRL')) return el
  const era = withSign(formatMoney(Math.abs(original.value), original.currency), original.value, modo)
  return (
    <Tooltip side="top" label={`Original: ${era}`}>
      <span tabIndex={0} className="inline-flex rounded-sm focus-visible:outline-2 focus-visible:outline-focus">
        {el}
        <span className="sr-only">, original {era}</span>
      </span>
    </Tooltip>
  )
}

/** Totais de moedas diferentes lado a lado, sem somar: "R$ 16.900,00 · € 1.198,48 · US$ 250,00". */
export function MoneyList({
  totais,
  className = '',
  vazio,
}: {
  totais: [string, number][]
  className?: string
  vazio?: string
}) {
  if (totais.length === 0) return <span className={className}>{vazio ?? formatMoney(0, 'BRL')}</span>
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-1.5 ${className}`}>
      {totais.map(([moeda, v], i) => (
        <span key={moeda} className="inline-flex items-baseline gap-x-1.5">
          {i > 0 && (
            <span aria-hidden className="text-text-subtle">
              ·
            </span>
          )}
          <Money value={v} currency={moeda} />
        </span>
      ))}
    </span>
  )
}
