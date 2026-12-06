import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

import { api, tokenStore } from '../api/client'
import type { LoginResponse } from '../api/types'

interface AuthState {
  isAuthenticated: boolean
  login: (email: string, senha: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

const EXPIRES_KEY = 'mf.expiresAt'

export function AuthProvider({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(tokenStore.subscribe, tokenStore.get)
  const queryClient = useQueryClient()

  const logout = useCallback(() => {
    tokenStore.set(null)
    try {
      localStorage.removeItem(EXPIRES_KEY)
    } catch {
      /* ignora */
    }
  }, [])

  // Ao sair (ou cair por 401), descarta todo o cache de dados do usuário.
  useEffect(() => {
    if (!token) queryClient.clear()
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
      logout()
      return
    }
    const id = window.setTimeout(logout, Math.min(ms, 2 ** 31 - 1))
    return () => window.clearTimeout(id)
  }, [token, logout])

  const login = useCallback(async (email: string, senha: string) => {
    const res = await api<LoginResponse>('/auth/login', { method: 'POST', body: { email, senha }, auth: false })
    try {
      localStorage.setItem(EXPIRES_KEY, res.expiresAt)
    } catch {
      /* ignora */
    }
    tokenStore.set(res.token)
  }, [])

  const value = useMemo(() => ({ isAuthenticated: !!token, login, logout }), [token, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fora do AuthProvider')
  return ctx
}
