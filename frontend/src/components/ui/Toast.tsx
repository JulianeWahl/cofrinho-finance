import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { IconAlert, IconCheck, IconClose, IconInfo } from '../icons'

export type ToastTone = 'success' | 'error' | 'info'

export interface ToastOptions {
  title: string
  description?: string
  tone?: ToastTone
  /** ms até sumir sozinho (padrão 5 s; erro 8 s) */
  duration?: number
}

interface ToastItem extends Required<Omit<ToastOptions, 'description'>> {
  id: number
  description?: string
}

const ToastContext = createContext<((t: ToastOptions) => void) | null>(null)

/** Mostra um aviso rápido, anunciado para leitor de tela. */
// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const toast = useContext(ToastContext)
  if (!toast) throw new Error('useToast precisa do <ToastProvider>')
  return toast
}

/** Igual ao useToast, mas sem quebrar fora do <ToastProvider> (para hooks de dados). */
// eslint-disable-next-line react-refresh/only-export-components
export function useToastSeHouver() {
  return useContext(ToastContext)
}

const tones: Record<ToastTone, { icon: typeof IconCheck; cls: string }> = {
  success: { icon: IconCheck, cls: 'bg-positive-soft text-positive' },
  error: { icon: IconAlert, cls: 'bg-negative-soft text-negative' },
  info: { icon: IconInfo, cls: 'bg-info-soft text-info' },
}

/**
 * Avisos no canto (computador) ou acima da barra de baixo (celular).
 * As duas regiões aria-live existem desde o início, vazias: assim o leitor de tela
 * anuncia o que entrar nelas. Erro usa "assertive" (interrompe), o resto "polite".
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)

  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), [])
  const toast = useCallback((t: ToastOptions) => {
    const tone = t.tone ?? 'success'
    const item: ToastItem = {
      id: ++seq.current,
      title: t.title,
      description: t.description,
      tone,
      duration: t.duration ?? (tone === 'error' ? 8000 : 5000),
    }
    setItems((l) => [...l.slice(-2), item])
  }, [])

  const value = useMemo(() => toast, [toast])
  const regiao = 'flex w-full flex-col items-center gap-2 sm:items-end'

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-6 sm:w-96 lg:bottom-6">
        <div role="status" aria-live="polite" aria-atomic="false" className={regiao}>
          {items.filter((t) => t.tone !== 'error').map((t) => (
            <Toast key={t.id} item={t} onDismiss={dismiss} />
          ))}
        </div>
        <div aria-live="assertive" aria-atomic="false" className={regiao}>
          {items.filter((t) => t.tone === 'error').map((t) => (
            <Toast key={t.id} item={t} onDismiss={dismiss} />
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  )
}

function Toast({ item, onDismiss }: { item: ToastItem; onDismiss: (id: number) => void }) {
  const [pausado, setPausado] = useState(false)
  useEffect(() => {
    if (pausado) return
    const timer = window.setTimeout(() => onDismiss(item.id), item.duration)
    return () => window.clearTimeout(timer)
  }, [pausado, item.id, item.duration, onDismiss])

  const { icon: Icon, cls } = tones[item.tone]
  return (
    <div
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      className="pointer-events-auto flex w-full max-w-sm animate-toast items-start gap-3 rounded-control border border-border bg-surface-overlay p-3 pr-2 text-text shadow-overlay"
    >
      <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${cls}`}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 py-1">
        <p className="text-body font-semibold">{item.title}</p>
        {item.description && <p className="mt-0.5 text-caption text-text-muted">{item.description}</p>}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="Fechar aviso"
        className="hit-44 flex size-8 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-fast hover:bg-fill hover:text-text"
      >
        <IconClose className="size-4" />
      </button>
    </div>
  )
}
