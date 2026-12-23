import type { Transaction } from '../../api/types'
import { CategoryTile } from '../CategoryTile'
import { IconArrowIn, IconArrowOut, IconEye, IconEyeOff, IconTransfer } from '../icons'
import { Badge, Money } from '../ui'

/** Valor já convertido para a moeda de exibição (com o original, se converteu). */
export interface ValorExibido {
  value: number
  currency: string
  original?: { value: number; currency: string }
}

/**
 * Uma linha do extrato: ícone (o da categoria no tile com a cor dela, ou entrada/saída/transferência),
 * descrição, categoria · conta, selos e valor com sinal (+ entrada, − saída).
 */
export function TransactionRow({
  t,
  cor,
  exibir,
  onToggleOculta,
  busy,
}: {
  t: Transaction
  /** cor do tile da categoria (useCorDaCategoria) */
  cor?: string | null
  exibir: (valor: number, moeda: Transaction['moeda']) => ValorExibido
  onToggleOculta: (t: Transaction) => void
  busy: boolean
}) {
  const transferencia = t.transferId !== null
  const receita = t.tipo === 'RECEITA'
  const Fallback = transferencia ? IconTransfer : receita ? IconArrowIn : IconArrowOut
  const titulo = t.descricao?.trim() || t.categoryNome || (transferencia ? 'Transferência' : 'Sem descrição')
  const meta = [transferencia ? 'Transferência' : t.categoryNome, t.accountNome].filter(Boolean).join(' · ')
  const v = exibir(t.valor, t.moeda)

  return (
    <li className={`group flex items-center gap-3 px-4 py-3 sm:px-5 ${t.oculta ? 'opacity-60' : ''}`}>
      {!transferencia && t.categoryId !== null ? (
        <CategoryTile icone={t.categoryIcone} cor={cor} />
      ) : (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-fill text-text-muted" aria-hidden>
          <Fallback className="size-4" />
        </span>
      )}

      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-semibold" title={t.descricao ?? undefined}>
          {titulo}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption font-normal text-text-muted">
          <span className="truncate">{meta}</span>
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
