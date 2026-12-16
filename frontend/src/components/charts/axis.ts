import type { ChartTheme } from '../../lib/chartTheme'
import { formatMoneyCompact } from '../../lib/money'
import { useValuesHidden } from '../../lib/privacy'

/**
 * Eixos padrão dos gráficos do Recharts. Com "esconder valores" ligado o eixo de
 * dinheiro some (os números), mas as barras e linhas continuam: dá para ver a forma.
 */
export function useChartAxes(theme: ChartTheme, currency: string) {
  const [hidden] = useValuesHidden()
  const tick = { fill: theme.axis, fontSize: 11, fontFamily: theme.font }
  return {
    hidden,
    x: { tick, tickLine: false, axisLine: { stroke: theme.grid } },
    y: hidden
      ? { tick: false, tickLine: false, axisLine: false, width: 8 }
      : {
          tick,
          tickLine: false,
          axisLine: false,
          width: 72,
          tickFormatter: (v: number) => formatMoneyCompact(v, currency),
        },
  } as const
}
