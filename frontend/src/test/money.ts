import type { Money } from '../lib/fx'
import { formatMoney, formatMoneyCompact } from '../lib/money'

/** Money de teste: em reais, sem conversão (respeita "esconder valores"). */
export function fakeMoney(currency = 'BRL'): Money {
  return {
    currency,
    source: currency,
    converted: false,
    unavailable: false,
    value: (v) => v,
    format: (v) => formatMoney(v, currency),
    formatCompact: (v) => formatMoneyCompact(v, currency),
  }
}
