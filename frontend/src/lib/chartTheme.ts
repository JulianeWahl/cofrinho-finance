import { useMemo } from 'react'

import { useTheme } from './theme'

/**
 * Cores e fonte dos gráficos, lidas dos tokens de src/index.css.
 *
 * O Recharts grava cor como atributo SVG, que não resolve var(--x); por isso os
 * valores são lidos do CSS já calculado (getComputedStyle) e relidos quando o
 * tema muda. Nenhuma cor mora aqui: tudo vem de --color-chart-* e afins.
 * A ordem de --color-chart-1…7 é a que garante a separação para daltonismo.
 */
export interface ChartTheme {
  series: string[]
  other: string
  income: string
  expense: string
  comparison: string
  surface: string
  grid: string
  axis: string
  text: string
  brand: string
  positive: string
  negative: string
  /** família e tamanho para ticks/legendas (mesma escala do app) */
  font: string
  fontSize: number
}

function token(css: CSSStyleDeclaration, name: string): string {
  return css.getPropertyValue(name).trim()
}

export function readChartTheme(): ChartTheme {
  const css = getComputedStyle(document.documentElement)
  const t = (n: string) => token(css, `--color-${n}`)
  return {
    series: [1, 2, 3, 4, 5, 6, 7].map((i) => t(`chart-${i}`)),
    other: t('chart-other'),
    income: t('chart-income'),
    expense: t('chart-expense'),
    comparison: t('chart-comparison'),
    surface: t('surface'),
    grid: t('chart-grid'),
    axis: t('chart-axis'),
    text: t('text'),
    brand: t('chart-brand'),
    positive: t('positive'),
    negative: t('negative'),
    font: token(css, '--font-sans'),
    fontSize: 12,
  }
}

/** Segue o tema escolhido no app: relê os tokens a cada troca de tema. */
export function useChartTheme(): ChartTheme {
  const { resolved } = useTheme()
  return useMemo(() => {
    void resolved
    return readChartTheme()
  }, [resolved])
}
