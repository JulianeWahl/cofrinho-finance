import { useEffect } from 'react'

import { usePersistentState } from '../lib/usePersistentState'

export const SIDEBAR_KEY = 'cf.sidebar.fechado'

/**
 * Menu lateral aberto ou recolhido: lembrado neste navegador e com atalho
 * Ctrl+B (⌘B no Mac). Devolve [recolhido, alternar].
 */
export function useSidebar(): [boolean, () => void] {
  const [fechado, setFechado] = usePersistentState(SIDEBAR_KEY, false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'b' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
      // em texto rico o Ctrl+B é negrito; em campos comuns não faz nada, então vale o atalho
      if ((e.target as HTMLElement | null)?.isContentEditable) return
      e.preventDefault()
      setFechado(!fechado)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fechado, setFechado])

  return [fechado, () => setFechado(!fechado)]
}
