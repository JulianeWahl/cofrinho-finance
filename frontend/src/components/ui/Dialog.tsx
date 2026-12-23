import { useEffect, useId, useRef } from 'react'
import type { FormEvent, ReactNode } from 'react'

import { IconClose } from '../icons'
import { Button } from './Button'
import { ErrorState } from './Feedback'

/**
 * Janela modal sobre a tela atual (no celular, folha que sobe de baixo).
 * Usa o <dialog> nativo com showModal(): foco preso dentro, o resto da página
 * fica inerte e Esc fecha. Ao fechar, o foco volta para quem abriu.
 */
export function Dialog({
  open,
  title,
  description,
  onClose,
  size = 'md',
  suspended = false,
  children,
}: {
  open: boolean
  title: string
  description?: ReactNode
  onClose: () => void
  size?: 'md' | 'lg'
  /**
   * Sai da frente sem perder o estado (ex.: enquanto a janela da Pluggy, que tem a
   * própria camada, está aberta). Quando volta a false, reaparece no mesmo passo.
   */
  suspended?: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const voltar = useRef<HTMLElement | null>(null)
  const ignorarFechar = useRef(false)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    const visivel = open && !suspended
    if (visivel && !d.open) {
      if (!voltar.current) {
        voltar.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      }
      d.showModal()
    }
    if (!visivel && d.open) {
      // suspenso: o evento "close" do <dialog> não pode virar onClose
      ignorarFechar.current = open
      d.close()
    }
    if (!open && voltar.current) {
      const alvo = voltar.current
      voltar.current = null
      if (alvo.isConnected) alvo.focus()
    }
  }, [open, suspended])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={(e) => {
        // o React repassa o "close" de um diálogo de dentro (ex.: lista de um MenuCampo) para este
        if (e.target !== e.currentTarget) return
        if (ignorarFechar.current) {
          ignorarFechar.current = false
          return
        }
        onClose()
      }}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`m-auto w-full ${size === 'lg' ? 'max-w-2xl' : 'max-w-lg'} rounded-panel border border-border bg-surface-overlay p-0 text-text shadow-dialog backdrop:bg-scrim open:animate-dialog open:backdrop:animate-fade max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none max-sm:open:animate-sheet`}
    >
      {open && (
        <div className="flex max-h-full flex-col">
          <span aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-fill-strong sm:hidden" />
          <div className="flex items-start justify-between gap-3 px-5 pt-4 sm:px-6 sm:pt-6">
            <div className="min-w-0">
              <h2 id={titleId} className="text-title">
                {title}
              </h2>
              {description && (
                <p id={descId} className="mt-1 text-body text-text-muted">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="hit-44 -mt-1 -mr-2 flex size-9 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-fast hover:bg-fill hover:text-text"
            >
              <IconClose className="size-5" />
            </button>
          </div>
          <div className="overflow-y-auto px-5 pt-4 pb-5 sm:px-6 sm:pb-6">{children}</div>
        </div>
      )}
    </dialog>
  )
}

/** Formulário de diálogo: campos + erro + Cancelar/Salvar. */
export function DialogForm({
  onSubmit,
  onCancel,
  submitLabel,
  cancelLabel = 'Cancelar',
  pending,
  error,
  children,
}: {
  onSubmit: () => void
  onCancel: () => void
  submitLabel: string
  cancelLabel?: string
  pending: boolean
  error: unknown
  children: ReactNode
}) {
  return (
    <form
      className="space-y-4"
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      {children}
      {error ? <ErrorState error={error} /> : null}
      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <Button onClick={onCancel}>{cancelLabel}</Button>
        <Button type="submit" variant="primary" loading={pending}>
          {pending ? 'Salvando…' : submitLabel}
        </Button>
      </div>
    </form>
  )
}

/** Confirmação de ação destrutiva (botão vermelho, texto explicando o que se perde). */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = 'Excluir',
  pending,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel?: string
  pending: boolean
  error: unknown
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Dialog open={open} title={title} onClose={onClose}>
      <div className="space-y-4">
        <div className="text-body text-text-muted">{children}</div>
        {error ? <ErrorState error={error} /> : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="danger" onClick={onConfirm} loading={pending}>
            {pending ? 'Aguarde…' : confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
