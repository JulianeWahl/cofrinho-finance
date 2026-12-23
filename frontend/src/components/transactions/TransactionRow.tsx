import type { Transaction } from '../../api/types'
import { GatinhoDaConta } from '../accounts/GatinhoDaConta'
import { CategoryTile } from '../CategoryTile'
import { IconEye, IconEyeOff } from '../icons'
import { Badge, Money } from '../ui'

/** Valor já convertido para a moeda de exibição (com o original, se converteu). */
export interface ValorExibido {
  value: number
  currency: string
  original?: { value: number; currency: string }
}

/**
 * Uma linha do extrato: ilustração (a da categoria, ou transferência, pagamento de fatura, entrada ou saída sem categoria),
 * descrição, categoria · conta, selos e valor com sinal (+ entrada, − saída).
 */
export function TransactionRow({
  t,
  pagamentoDeFatura = false,
  exibir,
  onToggleOculta,
  busy,
  gatinhoDaConta,
  onTrocarCategoria,
}: {
  t: Transaction
  /** transferência que vai para um cartão (ver ehPagamentoDeFatura) */
  pagamentoDeFatura?: boolean
  exibir: (valor: number, moeda: Transaction['moeda']) => ValorExibido
  onToggleOculta: (t: Transaction) => void
  busy: boolean
  /** o gatinho da conta (um dos 10 dos avatares), ao lado do nome dela */
  gatinhoDaConta?: number
  /** com isto, a categoria vira um botão para trocar (transferências não têm categoria para trocar) */
  onTrocarCategoria?: (t: Transaction) => void
}) {
  const transferencia = t.transferId !== null
  const receita = t.tipo === 'RECEITA'
  const titulo = t.descricao?.trim() || t.categoryNome || (transferencia ? 'Transferência' : 'Sem descrição')
  const categoria = transferencia ? (pagamentoDeFatura ? 'Pagamento de fatura' : 'Transferência') : t.categoryNome
  const v = exibir(t.valor, t.moeda)

  return (
    <li className={`group flex items-center gap-3 px-4 py-3 sm:px-5 ${t.oculta ? 'opacity-60' : ''}`}>
      {!transferencia && t.categoryId !== null ? (
        <CategoryTile icone={t.categoryIcone} />
      ) : (
        <CategoryTile
          especial={transferencia ? (pagamentoDeFatura ? 'pagamento-fatura' : 'transferencia') : receita ? 'entrada' : 'saida'}
        />
      )}

      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-semibold" title={t.descricao ?? undefined}>
          {titulo}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption font-normal text-text-muted">
          <span className="flex min-w-0 items-center gap-1">
            {onTrocarCategoria && !transferencia && categoria ? (
              <>
                <button
                  type="button"
                  onClick={() => onTrocarCategoria(t)}
                  title="Trocar categoria"
                  aria-label={`Trocar a categoria de ${titulo}, hoje ${categoria}`}
                  className="hit-44 truncate font-semibold text-brand-text underline-offset-2 hover:underline"
                >
                  {categoria}
                </button>
                {t.accountNome && <span aria-hidden>·</span>}
              </>
            ) : (
              <span className="truncate">{[categoria, t.accountNome].filter(Boolean).length > 1 ? `${categoria} · ` : categoria}</span>
            )}
            {t.accountNome && (
              <span className="flex min-w-0 items-center gap-1">
                {gatinhoDaConta !== undefined && (
                  <GatinhoDaConta gatinho={gatinhoDaConta} nome={t.accountNome} className="size-4 text-caption" px={16} />
                )}
                <span className="truncate">{t.accountNome}</span>
              </span>
            )}
          </span>
          {t.parcelaNumero !== null && (
            <Badge tone="info">
              Parcela {t.parcelaNumero}/{t.totalParcelas}
            </Badge>
          )}
          {t.oculta && <Badge icon={IconEyeOff}>Oculta</Badge>}
          {t.origem === 'TELEGRAM' && <Badge>via bot</Badge>}
          {(t.origem === 'OFX' || t.origem === 'PLUGGY') && <Badge>importada</Badge>}
        </div>
      </div>

      <p className="shrink-0 text-right text-body font-semibold">
        <span className="sr-only">{transferencia ? 'transferência' : receita ? 'entrada' : 'saída'}: </span>
        <Money
          value={receita ? v.value : -v.value}
          currency={v.currency}
          original={v.original && { value: receita ? v.original.value : -v.original.value, currency: v.original.currency }}
          sign="always"
          tone={!transferencia}
          className={transferencia ? 'text-text-muted' : ''}
        />
      </p>

      <button
        type="button"
        onClick={() => onToggleOculta(t)}
        disabled={busy}
        aria-pressed={t.oculta}
        title={t.oculta ? 'Mostrar nos relatórios' : 'Ocultar dos relatórios (continua no saldo)'}
        aria-label={`Ocultar ${titulo} dos relatórios`}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-fast hover:bg-fill hover:text-text disabled:opacity-40 pointer-fine:size-9 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:aria-pressed:opacity-100"
      >
        {t.oculta ? <IconEyeOff className="size-4" /> : <IconEye className="size-4" />}
      </button>
    </li>
  )
}
