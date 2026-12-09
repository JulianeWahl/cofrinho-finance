import type { Transaction } from '../../api/types'
import { Badge } from '../ui'

/** Uma linha do extrato: ícone, descrição, categoria · conta, selos e valor. */
export function TransactionRow({
  t,
  format,
  onToggleOculta,
  busy,
}: {
  t: Transaction
  format: (valor: number, moeda: Transaction['moeda']) => string
  onToggleOculta: (t: Transaction) => void
  busy: boolean
}) {
  const transferencia = t.transferId !== null
  const icone = transferencia ? '↔️' : (t.categoryIcone ?? (t.tipo === 'RECEITA' ? '💰' : '💸'))
  const titulo = t.descricao?.trim() || t.categoryNome || (transferencia ? 'Transferência' : 'Sem descrição')
  const meta = [transferencia ? 'Transferência' : t.categoryNome, t.accountNome].filter(Boolean).join(' · ')
  const receita = t.tipo === 'RECEITA'

  return (
    <li className={`group flex items-center gap-3 px-4 py-3 sm:px-5 ${t.oculta ? 'opacity-55' : ''}`}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-lg" aria-hidden>
        {icone}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold" title={t.descricao ?? undefined}>
          {titulo}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span className="truncate">{meta}</span>
          {t.parcelaNumero !== null && (
            <Badge tone="info">
              Parcela {t.parcelaNumero}/{t.totalParcelas}
            </Badge>
          )}
          {t.oculta && <Badge>Oculta</Badge>}
          {t.origem === 'TELEGRAM' && <Badge>via bot</Badge>}
          {(t.origem === 'OFX' || t.origem === 'PLUGGY') && <Badge>importada</Badge>}
        </div>
      </div>

      <p
        className={`shrink-0 text-right text-sm font-bold tabular-nums ${
          transferencia ? 'text-muted' : receita ? 'text-positive' : ''
        }`}
      >
        {receita ? '+ ' : '− '}
        {format(t.valor, t.moeda)}
      </p>

      <button
        type="button"
        onClick={() => onToggleOculta(t)}
        disabled={busy}
        title={t.oculta ? 'Mostrar nos relatórios' : 'Ocultar dos relatórios (continua no saldo)'}
        aria-label={t.oculta ? `Mostrar ${titulo} nos relatórios` : `Ocultar ${titulo} dos relatórios`}
        className="shrink-0 rounded-lg p-1.5 text-muted opacity-100 hover:bg-surface-2 hover:text-ink focus-visible:opacity-100 disabled:opacity-40 sm:opacity-0 sm:group-hover:opacity-100"
      >
        {t.oculta ? <EyeOff /> : <Eye />}
      </button>
    </li>
  )
}

function Eye() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function EyeOff() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
      <path d="M4 4l16 16M10.6 6a9.6 9.6 0 0 1 1.4-.1c6 0 9.5 6.1 9.5 6.1a17 17 0 0 1-3 3.6M6.6 7.3A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.2-1" />
    </svg>
  )
}
