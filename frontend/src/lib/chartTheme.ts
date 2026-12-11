import { useTheme } from './theme'

/**
 * Cores dos gráficos (paleta categórica validada para daltonismo nos dois modos;
 * a ordem dos slots é o que garante a separação — não reordenar).
 * Recharts grava cor como atributo SVG, que não resolve var(--x); por isso é JS.
 * As superfícies acompanham os tokens de src/index.css.
 */
const light = {
  series: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'],
  other: '#9a9aa2',
  surface: '#ffffff',
  grid: '#e7e7ec',
  axis: '#6b6b74',
  text: '#0b0b0f',
  brand: '#c93163',
  positive: '#157a3f',
  negative: '#c0362c',
}

const dark: typeof light = {
  series: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef'],
  other: '#6b6b72',
  surface: '#0c0c0e',
  grid: '#1f1f23',
  axis: '#8e8e96',
  text: '#f5f5f7',
  brand: '#f0739a',
  positive: '#5cd38a',
  negative: '#ff8a7e',
}

export type ChartTheme = typeof light

/** Segue o tema escolhido no app (não só o do sistema). */
export function useChartTheme(): ChartTheme {
  return useTheme().resolved === 'dark' ? dark : light
}
