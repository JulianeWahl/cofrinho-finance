import type { InputHTMLAttributes } from 'react'

/**
 * Interruptor liga/desliga. Por baixo é um checkbox de verdade com role="switch" (teclado:
 * Tab e Espaço; leitor de tela: "ligado/desligado"); o desenho é a cápsula com a bolinha.
 * Rotule com aria-labelledby (ou <label htmlFor>) e explique com aria-describedby.
 * Em cores forçadas, as bordas continuam visíveis e a bolinha muda de lado.
 */
export function Switch({
  checked,
  onCheckedChange,
  className = '',
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'role' | 'onChange' | 'checked'> & {
  checked: boolean
  onCheckedChange: (ligado: boolean) => void
}) {
  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      <input
        {...props}
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onCheckedChange(e.target.checked)}
        className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0"
      />
      <span
        aria-hidden
        className="flex h-7 w-12 items-center rounded-full border border-border-strong bg-fill p-0.5 transition-colors duration-fast peer-checked:border-brand peer-checked:bg-brand peer-hover:border-text-subtle peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:opacity-50"
      >
        <span
          className={`size-5.5 rounded-full border border-border bg-surface shadow-raised transition-transform duration-fast motion-reduce:transition-none ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </span>
    </span>
  )
}
