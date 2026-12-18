import { formatMoney, formatMoneyCompact, maskedMoney, withSign } from '../../lib/money'
import type { SignMode } from '../../lib/money'
import { useValuesHidden } from '../../lib/privacy'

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
 */
export function Money({
  value,
  currency,
  format,
  compact = false,
  sign = 'auto',
  tone = false,
  className = '',
}: {
  value: number
  currency?: string
  format?: (abs: number) => string
  compact?: boolean
  sign?: SignMode
  tone?: boolean
  className?: string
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
  return <span className={`whitespace-nowrap tabular-nums ${cor} ${className}`}>{withSign(texto, value, modo)}</span>
}
