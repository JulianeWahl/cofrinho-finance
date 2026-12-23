import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

import { api, tokenStore } from '../api/client'
import type { LoginResponse } from '../api/types'

interface AuthState {
  isAuthenticated: boolean
  login: (email: string, senha: string) => Promise<void>
  /** Entra com um token já emitido (ex.: ao confirmar o e-mail). */
  entrar: (res: LoginResponse) => void
  /** Encerra a sessão no servidor (o token deixa de valer) e aqui. */
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

const EXPIRES_KEY = 'cf.expiresAt'

export function AuthProvider({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(tokenStore.subscribe, tokenStore.get)
  const queryClient = useQueryClient()

  const sair = useCallback(() => {
    tokenStore.set(null)
    try {
      localStorage.removeItem(EXPIRES_KEY)
    } catch {
      /* ignora */
    }
  }, [])

  // Ao sair (ou cair por 401), descarta todo o cache de dados do usuário. Só na saída:
  // abrir já deslogado não pode apagar o que a tela de entrar acabou de pedir.
  const tinhaToken = useRef(!!token)
  useEffect(() => {
    if (!token && tinhaToken.current) queryClient.clear()
    tinhaToken.current = !!token
  }, [token, queryClient])

  // Encerra a sessão sozinho quando o token expira.
  useEffect(() => {
    if (!token) return
    let expiresAt = NaN
    try {
      expiresAt = Date.parse(localStorage.getItem(EXPIRES_KEY) ?? '')
    } catch {
      /* ignora */
    }
    if (Number.isNaN(expiresAt)) return
    const ms = expiresAt - Date.now()
    if (ms <= 0) {
      sair()
      return
    }
    const id = window.setTimeout(sair, Math.min(ms, 2 ** 31 - 1))
    return () => window.clearTimeout(id)
  }, [token, sair])

  const entrar = useCallback((res: LoginResponse) => {
    try {
      localStorage.setItem(EXPIRES_KEY, res.expiresAt)
    } catch {
      /* ignora */
    }
    tokenStore.set(res.token)
  }, [])

  const login = useCallback(
    async (email: string, senha: string) => {
      entrar(await api<LoginResponse>('/auth/login', { method: 'POST', body: { email, senha }, auth: false }))
    },
    [entrar],
  )

  const logout = useCallback(() => {
    // avisa o servidor (a sessão morre lá) sem esperar: sair é imediato mesmo offline
    if (tokenStore.get()) void api('/auth/logout', { method: 'POST' }).catch(() => {})
    sair()
  }, [sair])

  const value = useMemo(
    () => ({ isAuthenticated: !!token, login, entrar, logout }),
    [token, login, entrar, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fora do AuthProvider')
  return ctx
}
