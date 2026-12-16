/**
 * Listra fina das saídas: a cor da saída com riscos diagonais de pouco contraste.
 * Vai dentro do <defs> do gráfico; a barra usa fill={`url(#${id})`}.
 * As cores vêm de classes (tokens), então seguem o tema sem reler nada.
 */
export function ExpenseHatch({ id }: { id: string }) {
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={5} height={5} patternTransform="rotate(45)">
      <rect width={5} height={5} className="fill-chart-expense" />
      <line x1={1} y1={0} x2={1} y2={5} className="stroke-chart-expense-stripe" strokeWidth={1.5} />
    </pattern>
  )
}
