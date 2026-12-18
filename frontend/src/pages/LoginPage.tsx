import { useState } from 'react'
import type { FormEvent } from 'react'

import { useAuth } from '../auth/AuthContext'
import { CatMark } from '../components/Logo'
import { Button, ErrorState, Field, TextInput } from '../components/ui'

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
          <CatMark className="size-16" />
          <h1 className="mt-4 text-display">cofrinho</h1>
          <p className="mt-1 text-body text-text-muted">{frase}</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 rounded-panel border border-border bg-surface p-6 shadow-raised">
          <Field label="E-mail">
            <TextInput
              type="email"
              autoComplete="username"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label="Senha">
            <TextInput
              type="password"
              autoComplete="current-password"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
          </Field>

          {error && <ErrorState error={new Error(error)} />}

          <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
            {loading ? 'Abrindo o cofrinho…' : 'Entrar'}
          </Button>
        </form>
        <p className="mt-6 text-center text-caption text-text-muted">BRL e EUR · seus dados ficam no seu servidor</p>
      </div>
    </main>
  )
}
