import { useState } from 'react'
import type { FormEvent } from 'react'

import { useAuth } from '../auth/AuthContext'
import { PiggyMark } from '../components/Logo'
import { Button, inputClass } from '../components/ui'

const FRASES = [
  'Cada real registrado é um real que você entende.',
  'O cofrinho não julga. Só mostra.',
  'Pequenos gastos, grandes descobertas.',
]

export function LoginPage() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [frase] = useState(() => FRASES[new Date().getDate() % FRASES.length])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await login(email, senha)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no login.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <PiggyMark className="size-16" />
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight">cofrinho</h1>
          <p className="mt-1 text-sm text-muted">{frase}</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 rounded-card border border-line bg-surface p-6 shadow-card">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            E-mail
            <input
              type="email"
              autoComplete="username"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${inputClass} h-11`}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Senha
            <input
              type="password"
              autoComplete="current-password"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className={`${inputClass} h-11`}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-negative-soft px-3 py-2 text-sm text-negative">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" disabled={loading} className="h-11 w-full">
            {loading ? 'Abrindo o cofrinho…' : 'Entrar'}
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-muted">BRL e EUR · seus dados ficam no seu servidor</p>
      </div>
    </main>
  )
}
