import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { IconInfo } from '../icons'

const LARGURA = 256 // w-64
const MARGEM = 8

/**
 * Ícone ⓘ pequeno com uma explicação: aparece ao passar o mouse, ao focar pelo teclado
 * ou ao tocar (no celular). O texto é a descrição do botão (aria-describedby), então o
 * leitor de tela lê junto. Esc fecha. A dica vai num portal, presa à tela: nenhum quadro
 * com overflow-hidden (faixas de números, cartões) corta o texto.
 */
export function InfoDica({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  const id = useId()
  const [aberta, setAberta] = useState(false)
  const [passando, setPassando] = useState(false)
  const [focada, setFocada] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const dica = useRef<HTMLSpanElement>(null)
  const visivel = aberta || passando || focada

  const posicionar = useCallback(() => {
    const r = botao.current?.getBoundingClientRect()
    if (!r) return
    const left = Math.max(MARGEM, Math.min(r.left, window.innerWidth - LARGURA - MARGEM))
    setPos({ top: r.bottom + MARGEM, left })
  }, [])

  useLayoutEffect(() => {
    if (visivel) posicionar()
  }, [visivel, posicionar])

  useEffect(() => {
    if (!visivel) return
    window.addEventListener('scroll', posicionar, true)
    window.addEventListener('resize', posicionar)
    return () => {
      window.removeEventListener('scroll', posicionar, true)
      window.removeEventListener('resize', posicionar)
    }
  }, [visivel, posicionar])

  useEffect(() => {
    if (!aberta) return
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Node
      if (!botao.current?.contains(alvo) && !dica.current?.contains(alvo)) setAberta(false)
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [aberta])

  return (
    <span className="inline-flex">
      <button
        ref={botao}
        type="button"
        aria-label={rotulo}
        aria-describedby={id}
        aria-expanded={aberta}
        onClick={() => setAberta((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setAberta(false)
            setFocada(false)
          }
        }}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setPassando(true)}
        onPointerLeave={() => setPassando(false)}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && setFocada(true)}
        onBlur={() => setFocada(false)}
        className="hit-44 -my-1 inline-flex size-6 items-center justify-center rounded-full text-text-subtle transition-colors duration-fast hover:text-text-muted"
      >
        <IconInfo className="size-4" />
      </button>
      {createPortal(
        <span
          ref={dica}
          id={id}
          role="tooltip"
          style={pos ? { top: pos.top, left: pos.left } : undefined}
          className={`fixed z-50 w-64 rounded-field bg-text px-3 py-2 text-caption font-medium text-text-inverse shadow-overlay transition-opacity duration-fast ${
            visivel && pos ? 'visible opacity-100' : 'invisible opacity-0'
          }`}
        >
          {children}
        </span>,
        document.body,
      )}
    </span>
  )
}
