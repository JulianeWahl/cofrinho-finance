/** Amostra de cor das séries, igual na legenda, na dica e na tabela. */
export type Swatch = 'income' | 'expense' | 'brand' | 'brand-bar' | 'comparison' | 'serie-1' | 'serie-2' | 'linha-2'

const SWATCH: Record<Swatch, string> = {
  income: 'size-2.5 rounded-sm bg-chart-income',
  // saídas: a mesma listra fina das barras (a cor nunca fica sozinha)
  expense: 'size-2.5 rounded-sm hatch-expense',
  'brand-bar': 'size-2.5 rounded-sm bg-chart-brand',
  brand: 'h-0.5 w-4 rounded-full bg-chart-brand',
  comparison: 'w-4 border-t-2 border-dashed border-chart-comparison',
  // áreas empilhadas (1ª e 2ª cor da paleta categórica) e uma segunda linha
  'serie-1': 'size-2.5 rounded-sm bg-chart-1',
  'serie-2': 'size-2.5 rounded-sm bg-chart-2',
  'linha-2': 'h-0.5 w-4 rounded-full bg-chart-2',
}

export function SwatchMark({ kind }: { kind: Swatch }) {
  return <span aria-hidden className={`inline-block shrink-0 ${SWATCH[kind]}`} />
}
