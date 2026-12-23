/*
 * Vitrine dos componentes base (só em desenvolvimento: /componentes.html).
 * Não entra no build de produção: o Vite só empacota o index.html.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '../index.css'
import { ToastProvider } from '../components/ui'
import { initTheme } from '../lib/theme'
import { Vitrine } from './VitrineTela'

initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <div className="min-h-dvh">
        <Vitrine />
      </div>
    </ToastProvider>
  </StrictMode>,
)
