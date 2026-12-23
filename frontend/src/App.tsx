import { lazy, Suspense } from 'react'

import { useAuth } from './auth/AuthContext'
import { Spinner } from './components/ui'
import { useRawHash } from './lib/router'
import { LoginPage } from './pages/LoginPage'
import { PrivacidadePage } from './pages/PrivacidadePage'

// O app (e o Recharts) só é baixado depois do login: a tela de login abre leve.
const AuthenticatedApp = lazy(() => import('./app/AuthenticatedApp'))

export default function App() {
  const { isAuthenticated } = useAuth()
  // a política de privacidade abre com ou sem login
  if (useRawHash().split('?')[0] === '/privacidade') return <PrivacidadePage autenticado={isAuthenticated} />
  if (!isAuthenticated) return <LoginPage />
  return (
    <Suspense fallback={<Spinner />}>
      <AuthenticatedApp />
    </Suspense>
  )
}
