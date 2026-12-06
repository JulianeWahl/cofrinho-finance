import { lazy, Suspense } from 'react'

import { useAuth } from './auth/AuthContext'
import { Spinner } from './components/ui'
import { LoginPage } from './pages/LoginPage'

// Dashboard (e Recharts) só são baixados depois do login: a tela de login abre leve.
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })))

export default function App() {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) return <LoginPage />
  return (
    <Suspense fallback={<Spinner />}>
      <Dashboard />
    </Suspense>
  )
}
