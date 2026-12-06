import { lazy, Suspense } from 'react'

import { useAuth } from './auth/AuthContext'
import { Spinner } from './components/ui'
import { LoginPage } from './pages/LoginPage'

// O app (e o Recharts) só é baixado depois do login: a tela de login abre leve.
const AuthenticatedApp = lazy(() => import('./app/AuthenticatedApp'))

export default function App() {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) return <LoginPage />
  return (
    <Suspense fallback={<Spinner />}>
      <AuthenticatedApp />
    </Suspense>
  )
}
