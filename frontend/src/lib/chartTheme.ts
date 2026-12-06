import { useSyncExternalStore } from 'react'

/**
 * Cores dos gráficos (paleta categórica validada para daltonismo nos dois modos;
 * a ordem dos slots é o que garante a separação — não reordenar).
 * Recharts grava cor como atributo SVG, que não resolve var(--x); por isso é JS.
 */
const light = {
  series: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'],
  other: '#a3a3a3',
  surface: '#ffffff',
  grid: '#e5e5e5',
  axis: '#737373',
  text: '#191919',
}

const dark: typeof light = {
  series: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef'],
  other: '#6b6b6b',
  surface: '#18181b',
  grid: '#2e2e33',
  axis: '#9c9c9c',
  text: '#efefef',
}

export type ChartTheme = typeof light

const query = '(prefers-color-scheme: dark)'

function subscribe(cb: () => void) {
  const mq = window.matchMedia(query)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

export function useChartTheme(): ChartTheme {
  const isDark = useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
  return isDark ? dark : light
}
