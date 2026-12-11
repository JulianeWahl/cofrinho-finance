import { useSyncExternalStore } from 'react'

/** Só dois temas: claro e escuro (all black). O escuro é o padrão. */
export type ResolvedTheme = 'light' | 'dark'

const KEY = 'cf.theme'
const listeners = new Set<() => void>()

function read(): ResolvedTheme {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

let theme: ResolvedTheme = read()

function apply() {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#f5f5f7')
  listeners.forEach((l) => l())
}

/** Chamado uma vez no main.tsx; o theme-init.js já aplica antes do React (sem "piscar"). */
export function initTheme() {
  apply()
}

export function setTheme(t: ResolvedTheme) {
  theme = t
  try {
    localStorage.setItem(KEY, t)
  } catch {
    /* sem armazenamento: vale só nesta aba */
  }
  apply()
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function useTheme(): { resolved: ResolvedTheme } {
  return { resolved: useSyncExternalStore(subscribe, () => theme) }
}
