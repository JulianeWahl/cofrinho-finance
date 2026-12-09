import { useSyncExternalStore } from 'react'

/** Preferência do usuário: seguir o sistema, ou fixar claro/escuro. */
export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

const KEY = 'cf.theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

function readPreference(): ThemePreference {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

let preference: ThemePreference = readPreference()

function resolve(p: ThemePreference): ResolvedTheme {
  if (p !== 'system') return p
  return media().matches ? 'dark' : 'light'
}

function apply() {
  document.documentElement.dataset.theme = resolve(preference)
  listeners.forEach((l) => l())
}

/** Chamado uma vez no main.tsx; o index.html já aplica antes do React (sem "piscar"). */
export function initTheme() {
  apply()
  media().addEventListener('change', () => {
    if (preference === 'system') apply()
  })
}

export function setThemePreference(p: ThemePreference) {
  preference = p
  try {
    if (p === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, p)
  } catch {
    /* sem armazenamento: vale só nesta aba */
  }
  apply()
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function useTheme(): { preference: ThemePreference; resolved: ResolvedTheme } {
  const pref = useSyncExternalStore(subscribe, () => preference)
  const resolved = useSyncExternalStore(subscribe, () => resolve(preference))
  return { preference: pref, resolved }
}
