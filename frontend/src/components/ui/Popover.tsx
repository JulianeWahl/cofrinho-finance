import { createContext, useContext, useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'

import { IconClose } from '../icons'

const CloseContext = createContext<() => void>(() => {})

/** Dentro do conteúdo de um Popover: fecha e devolve o foco ao botão que abriu. */
// eslint-disable-next-line react-refresh/only-export-components
export function usePopoverClose(): () => void {
  return useContext(CloseContext)
}

/**
 * Painel que abre a partir de um botão: ancorado embaixo dele no computador e
 * folha que sobe de baixo no celular. Esc ou clique fora fecham e o foco volta
 * para o botão. Não é modal: o resto da página continua lá.
 */
export function Popover({
  open,
  onOpenChange,
  title,
  trigger,
  alinhar = 'direita',
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** Recebe as props de acessibilidade para espalhar no botão que abre. */
  trigger: (props: {
    'aria-expanded': boolean
    /** só existe com o painel aberto (antes disso o id não está na página) */
    'aria-controls': string | undefined
    'aria-haspopup': 'dialog'
    onClick: () => void
    ref: React.Ref<HTMLButtonElement>
  }) => ReactNode
  /** De que lado do botão o painel se apoia no computador (direita: cresce para a esquerda). */
  alinhar?: 'direita' | 'esquerda'
  /** Conteúdo (use usePopoverClose() dentro dele para fechar a partir de uma ação). */
  children: ReactNode
}) {
  const panelId = useId()
  const titleId = useId()
  const botao = useRef<HTMLButtonElement>(null)
  const painel = useRef<HTMLDivElement>(null)
  const raiz = useRef<HTMLDivElement>(null)
  const devolverFoco = useRef(false)
  // fechar por dentro (botão ✕ ou ação do conteúdo): o foco volta ao botão que abriu
  const fecharEFocar = () => {
    devolverFoco.current = true
    onOpenChange(false)
  }

  useEffect(() => {
    if (!open && devolverFoco.current) {
      devolverFoco.current = false
      botao.current?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    // foco vai para o painel (o título é anunciado) sem pular para o meio dele
    painel.current?.focus()
    const fechar = (devolverFoco: boolean) => {
      onOpenChange(false)
      if (devolverFoco) botao.current?.focus()
    }
    const fora = (e: PointerEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) fechar(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        fechar(true)
      }
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', esc)
    }
  }, [open, onOpenChange])

  return (
    <div ref={raiz} className="relative">
      {trigger({
        'aria-expanded': open,
        'aria-controls': open ? panelId : undefined,
        'aria-haspopup': 'dialog',
        onClick: () => onOpenChange(!open),
        ref: botao,
      })}
      {open && (
        <>
          {/* fundo escurecido só no celular (no computador o painel é leve) */}
          <div aria-hidden className="fixed inset-0 z-40 bg-scrim animate-fade sm:hidden" />
          <div
            ref={painel}
            id={panelId}
            role="dialog"
            aria-labelledby={titleId}
            tabIndex={-1}
            // seguir um link de dentro fecha o painel
            onClick={(e) => (e.target as HTMLElement).closest('a') && onOpenChange(false)}
            className={`fixed inset-x-0 bottom-0 z-50 flex max-h-sheet flex-col rounded-t-panel border border-border bg-surface-overlay text-text shadow-dialog outline-none animate-sheet sm:absolute sm:inset-x-auto sm:top-full ${alinhar === 'direita' ? 'sm:right-0' : 'sm:left-0'} sm:bottom-auto sm:mt-2 sm:w-96 sm:rounded-card sm:shadow-overlay sm:animate-popover`}
          >
            <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-fill-strong sm:hidden" />
            <div className="flex items-center justify-between gap-3 px-5 pt-3 sm:px-4 sm:pt-4">
              <h2 id={titleId} className="text-title">
                {title}
              </h2>
              <button
                type="button"
                onClick={fecharEFocar}
                aria-label="Fechar"
                className="hit-44 -mr-2 flex size-9 items-center justify-center rounded-full text-text-muted transition-colors duration-fast hover:bg-fill hover:text-text"
              >
                <IconClose className="size-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 pt-3 pb-safe sm:px-4 sm:pb-4">
              <CloseContext.Provider value={fecharEFocar}>{children}</CloseContext.Provider>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
