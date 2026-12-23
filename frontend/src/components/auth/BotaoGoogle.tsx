import { useEffect, useRef, useState } from 'react'

import { api } from '../../api/client'
import type { LoginResponse } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { useTheme } from '../../lib/theme'
import { IconAlert } from '../icons'
import { ErrorState, Skeleton } from '../ui'

/** O pedacinho do Google Identity Services (accounts.google.com/gsi/client) que o app usa. */
interface Gsi {
  initialize: (o: {
    client_id: string
    callback: (r: { credential?: string }) => void
    ux_mode?: 'popup'
    auto_select?: boolean
    cancel_on_tap_outside?: boolean
    itp_support?: boolean
  }) => void
  renderButton: (
    el: HTMLElement,
    o: { theme: string; size: string; text: string; shape: string; width: number; locale: string; logo_alignment: string },
  ) => void
  disableAutoSelect: () => void
}
declare global {
  interface Window {
    google?: { accounts?: { id?: Gsi } }
  }
}

export const GSI_URL = 'https://accounts.google.com/gsi/client'
let carregando: Promise<Gsi> | null = null

/** Carrega o script do Google uma vez, só quando uma tela de entrada pede. */
function carregarGsi(): Promise<Gsi> {
  const pronto = window.google?.accounts?.id
  if (pronto) return Promise.resolve(pronto)
  carregando ??= new Promise<Gsi>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = GSI_URL
    s.async = true
    s.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('sem gsi')))
    s.onerror = () => {
      carregando = null
      reject(new Error('Não deu para carregar o botão do Google.'))
    }
    document.head.appendChild(s)
  })
  return carregando
}

/**
 * Enquanto a tela de consentimento do Google estiver "Em teste", só os e-mails liberados lá
 * entram; os outros veem "acesso bloqueado" na janelinha do Google, que não avisa o app.
 * Publicado o app, ponha VITE_GOOGLE_EM_TESTE=false no build.
 */
const EM_TESTE = import.meta.env.VITE_GOOGLE_EM_TESTE !== 'false'
/** Quanto esperar a resposta do Google depois que a janelinha fecha. */
const ESPERA_RESPOSTA_MS = 1500

/**
 * Botão oficial "Entrar com Google". O Google devolve um token de identidade, que o backend
 * confere (assinatura, app, validade, e-mail verificado) antes de abrir a sessão.
 */
export function BotaoGoogle({
  clientId,
  texto,
  convite = null,
  aoConfirmar,
}: {
  clientId: string
  texto: 'signin_with' | 'signup_with' | 'continue_with'
  convite?: string | null
  /** em vez de entrar: entrega o token a quem pediu (ex.: confirmar que é você no Admin) */
  aoConfirmar?: (credencial: string) => Promise<void>
}) {
  const { entrar } = useAuth()
  const { resolved } = useTheme()
  const lugar = useRef<HTMLDivElement>(null)
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'falhou'>('carregando')
  const [erro, setErro] = useState<Error | null>(null)
  const [emTeste, setEmTeste] = useState(false)
  const conviteAtual = useRef(convite)
  const confirmarAtual = useRef(aoConfirmar)
  useEffect(() => {
    conviteAtual.current = convite
    confirmarAtual.current = aoConfirmar
  }, [convite, aoConfirmar])
  // a janelinha do Google abriu (a página perdeu o foco com o ponteiro no botão) e ainda não respondeu
  const esperando = useRef(false)
  const sobre = useRef(false)

  useEffect(() => {
    let vivo = true
    carregarGsi()
      .then((gsi) => {
        if (!vivo || !lugar.current) return
        gsi.initialize({
          client_id: clientId,
          ux_mode: 'popup',
          auto_select: false,
          cancel_on_tap_outside: true,
          itp_support: true,
          callback: async ({ credential }) => {
            esperando.current = false
            setEmTeste(false)
            if (!credential) return
            setErro(null)
            try {
              if (confirmarAtual.current) {
                await confirmarAtual.current(credential)
                return
              }
              entrar(
                await api<LoginResponse>('/auth/google', {
                  method: 'POST',
                  auth: false,
                  body: { credencial: credential, convite: conviteAtual.current },
                }),
              )
            } catch (err) {
              setErro(err instanceof Error ? err : new Error('Não deu para entrar com o Google.'))
            }
          },
        })
        const largura = Math.min(400, Math.max(200, Math.round(lugar.current.getBoundingClientRect().width)))
        lugar.current.replaceChildren()
        gsi.renderButton(lugar.current, {
          theme: resolved === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: texto,
          shape: 'pill',
          width: largura,
          locale: 'pt-BR',
          logo_alignment: 'center',
        })
        setEstado('pronto')
      })
      .catch(() => vivo && setEstado('falhou'))
    return () => {
      vivo = false
    }
  }, [clientId, texto, resolved, entrar])

  // a janelinha fechou sem token: no modo de teste, o Google recusou quem não está liberado
  useEffect(() => {
    let timer = 0
    const saiu = () => {
      if (sobre.current) esperando.current = true
    }
    const voltou = () => {
      if (!esperando.current) return
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (esperando.current) {
          esperando.current = false
          setEmTeste(true)
        }
      }, ESPERA_RESPOSTA_MS)
    }
    window.addEventListener('blur', saiu)
    window.addEventListener('focus', voltou)
    return () => {
      window.removeEventListener('blur', saiu)
      window.removeEventListener('focus', voltou)
      window.clearTimeout(timer)
    }
  }, [])

  if (estado === 'falhou') {
    return <p className="text-center text-caption text-text-muted">O botão do Google não carregou. Entre com e-mail e senha.</p>
  }

  return (
    <div className="space-y-3">
      <div
        className="relative flex min-h-11 justify-center"
        onPointerEnter={() => (sobre.current = true)}
        onPointerLeave={() => (sobre.current = false)}
      >
        {estado === 'carregando' && <Skeleton className="absolute inset-0 rounded-full" />}
        <div ref={lugar} className="flex w-full max-w-100 justify-center" />
      </div>
      {emTeste && (
        <p role="alert" className="flex items-start gap-2 rounded-control bg-warning-soft px-3 py-2 text-body text-warning">
          <IconAlert className="mt-0.5 size-4 shrink-0" />
          <span>
            {EM_TESTE
              ? 'A entrada com Google ainda está em teste. Por enquanto, só os e-mails liberados conseguem entrar. Use e-mail e senha.'
              : 'O Google não confirmou a entrada. Tente de novo ou use e-mail e senha.'}
          </span>
        </p>
      )}
      {erro && <ErrorState error={erro} />}
    </div>
  )
}

/** Separador "ou" entre o formulário e o botão do Google. */
export function Ou() {
  return (
    <div className="flex items-center gap-3 text-caption text-text-subtle" aria-hidden>
      <span className="h-px flex-1 bg-border" />
      ou
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}
