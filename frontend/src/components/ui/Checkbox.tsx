import type { InputHTMLAttributes } from 'react'

import { IconCheck } from '../icons'

/**
 * Caixa de marcar desenhada, para escolher itens numa lista (importar estas linhas,
 * contas da reserva). Para ligar/desligar uma opção, use o Switch.
 * Por baixo é um checkbox de verdade: teclado, leitor de tela e validação do navegador.
 */
export function Checkbox({ className = '', ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <span className={`relative inline-flex size-5 shrink-0 ${className}`}>
      <input
        {...props}
        type="checkbox"
        className="peer size-5 cursor-pointer appearance-none rounded-sm border border-border-strong bg-surface transition-colors duration-fast checked:border-brand checked:bg-brand hover:border-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50"
      />
      <IconCheck
        aria-hidden
        className="pointer-events-none absolute inset-0 m-auto size-3.5 text-on-brand opacity-0 peer-checked:opacity-100"
        strokeWidth={3}
      />
    </span>
  )
}
