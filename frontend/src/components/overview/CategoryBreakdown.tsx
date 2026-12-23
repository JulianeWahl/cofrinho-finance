import type { CategoryComparison, Nivel } from '../../api/types'
import { rankCategories } from '../../lib/categoryRanking'
import type { Money as MoneyFx } from '../../lib/fx'
import { addMonths, monthName } from '../../lib/month'
import { href } from '../../lib/router'
import { CategoryTile } from '../CategoryTile'
import { IconTrendDown, IconTrendUp } from '../icons'
import { Card, Empty, Money, Progress, QueryState, Segmented, Skeleton } from '../ui'
import type { QueryLike } from '../ui'

const pct = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

/** Só as maiores; o resto fica na tela de Categorias. */
const MAIORES = 5

/** Para onde foi o dinheiro: barras por categoria ou grupo, com a variação contra o mês anterior. */
export function CategoryBreakdown({
  query,
  money,
  nivel,
  onNivel,
}: {
  query: QueryLike<CategoryComparison>
  money: MoneyFx
  nivel: Nivel
  onNivel: (n: Nivel) => void
}) {
  const data = query.data
  return (
    <Card
      title="Para onde foi o dinheiro"
      subtitle={
        data ? (
          <>
            <Money value={money.value(data.total)} currency={money.currency} /> em despesas
          </>
        ) : undefined
      }
      action={
        <Segmented
          label="Agrupar por"
          value={nivel}
          onChange={onNivel}
          options={[
            { value: 'CATEGORIA', label: 'Categorias' },
            { value: 'GRUPO', label: 'Grupos' },
          ]}
        />
      }
    >
      <QueryState
        query={query}
        loading={
          <ul className="space-y-4" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => (
              <li key={i} className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-control" />
                <span className="flex-1 space-y-2">
                  <Skeleton className="block h-4 w-3/4" />
                  <Skeleton className="block h-2 w-full" />
                </span>
              </li>
            ))}
          </ul>
        }
        isEmpty={(d) => rankCategories(d.categorias, d.total, MAIORES).length === 0}
        empty={<Empty>Nenhuma despesa neste mês.</Empty>}
      >
        {(d) => <Lista data={d} money={money} />}
      </QueryState>
    </Card>
  )
}

function Lista({ data, money }: { data: CategoryComparison; money: MoneyFx }) {
  const todas = rankCategories(data.categorias, data.total, Number.MAX_SAFE_INTEGER)
  const rows = todas.slice(0, MAIORES)
  const anterior = monthName(addMonths(data.mes, -1))
  return (
    <>
      <ul className="space-y-3">
        {rows.map((r) => {
          const content = (
            <>
              <div className="flex items-center gap-3">
                {/* "Outras" fica cinza: não é uma categoria */}
                <CategoryTile icone={r.icone} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-body font-semibold">{r.nome}</span>
                    <Money value={money.value(r.atual)} currency={money.currency} className="shrink-0 text-body font-semibold" />
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-caption font-normal text-text-muted">
                    <span>{pct.format(r.percentual)}% do total</span>
                    <Variacao valor={r.variacao} anterior={anterior} />
                  </div>
                </div>
              </div>
              <div className="mt-2 ml-12">
                <Progress value={Math.max(r.barra, 2)} label={`${r.nome}: ${pct.format(r.percentual)}% das despesas`} />
              </div>
            </>
          )
          return (
            <li key={r.categoryId ?? 'outras'}>
              {r.categoryId === null ? (
                <div className="p-1.5">{content}</div>
              ) : (
                <a
                  href={href('/panorama/extrato', { cat: r.categoryId, mes: data.mes, tipo: 'DESPESA' })}
                  className="block rounded-control p-1.5 transition-colors duration-fast hover:bg-fill"
                  title={`Ver as transações de ${r.nome}`}
                >
                  {content}
                </a>
              )}
            </li>
          )
        })}
      </ul>
      <a
        href={href('/panorama/categorias')}
        className="mt-3 inline-flex min-h-11 items-center px-1.5 text-body font-semibold text-brand-text underline-offset-2 hover:underline pointer-fine:min-h-9"
      >
        {todas.length > MAIORES ? `Ver todas as ${todas.length} categorias` : 'Ver todas as categorias'}
      </a>
    </>
  )
}

/** Ícone + texto: subiu (âmbar), caiu (verde), "novo" quando não havia gasto antes. */
function Variacao({ valor, anterior }: { valor: number | null; anterior: string }) {
  if (valor === null) return <span className="font-semibold text-info">novo este mês</span>
  const v = Math.round(valor)
  if (v === 0) return <span>igual a {anterior}</span>
  const Seta = v > 0 ? IconTrendUp : IconTrendDown
  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold ${v > 0 ? 'text-warning' : 'text-positive'}`}
      title={`comparado com ${anterior}`}
    >
      <Seta className="size-3.5" />
      {v > 0 ? 'mais' : 'menos'} {Math.abs(v)}% <span className="sr-only">que em {anterior}</span>
      <span aria-hidden>vs {anterior.slice(0, 3)}</span>
    </span>
  )
}
