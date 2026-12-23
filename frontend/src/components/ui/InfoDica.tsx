import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { IconInfo } from '../icons'

/**
 * Ícone ⓘ pequeno com uma explicação: aparece ao passar o mouse, ao focar pelo teclado
 * ou ao tocar (no celular). O texto é a descrição do botão (aria-describedby), então o
 * leitor de tela lê junto. Esc fecha.
 */
export function InfoDica({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  const id = useId()
  const [aberta, setAberta] = useState(false)
  const raiz = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!aberta) return
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAberta(false)
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [aberta])

  return (
    <span ref={raiz} className="group/info relative inline-flex">
      <button
        type="button"
        aria-label={rotulo}
        aria-describedby={id}
        aria-expanded={aberta}
        onClick={() => setAberta((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setAberta(false)
        }}
        className="hit-44 inline-flex size-6 items-center justify-center rounded-full text-text-subtle transition-colors duration-fast hover:text-text-muted"
      >
        <IconInfo className="size-4" />
      </button>
      <span
        id={id}
        role="tooltip"
        className={`absolute top-full left-0 z-50 mt-2 w-64 rounded-field bg-text px-3 py-2 text-caption font-medium text-text-inverse shadow-overlay transition-opacity duration-fast group-hover/info:visible group-hover/info:opacity-100 group-has-focus-visible/info:visible group-has-focus-visible/info:opacity-100 ${
          aberta ? 'visible opacity-100' : 'invisible opacity-0'
        }`}
      >
        {children}
      </span>
    </span>
  )
}
