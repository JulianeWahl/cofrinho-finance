import type { Account, DisplayCurrency } from '../api/types'
import { buttonClass, Select } from './ui'

export type AccountSelection = number | 'all'

export function Header({
  userName,
  accounts,
  canSelectAll,
  selected,
  onSelect,
  currency,
  onCurrency,
  onLogout,
}: {
  userName?: string
  accounts: Account[]
  canSelectAll: boolean
  selected: AccountSelection
  onSelect: (v: AccountSelection) => void
  currency: DisplayCurrency
  onCurrency: (c: DisplayCurrency) => void
  onLogout: () => void
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
      <div className="mx-auto flex max-w-7xl flex-wrap items-end gap-3 px-4 py-3">
        <div className="mr-auto flex items-center gap-2 self-center">
          <img src="/favicon.svg" alt="" className="size-7" />
          <span className="font-semibold">cofrinho-finance</span>
        </div>

        <Select
          label="Conta"
          value={String(selected)}
          onChange={(e) => onSelect(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          className="min-w-44"
        >
          {canSelectAll && <option value="all">Todas as contas</option>}
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nome} · {a.moeda}
            </option>
          ))}
        </Select>

        <Select
          label="Exibir em"
          value={currency}
          onChange={(e) => onCurrency(e.target.value as DisplayCurrency)}
        >
          <option value="BRL">BRL (R$)</option>
          <option value="EUR">EUR (€)</option>
          <option value="USD">USD (US$)</option>
        </Select>

        <div className="flex items-center gap-2">
          {userName && <span className="hidden text-sm text-zinc-500 sm:inline dark:text-zinc-400">{userName}</span>}
          <button type="button" onClick={onLogout} className={buttonClass}>
            Sair
          </button>
        </div>
      </div>
    </header>
  )
}
