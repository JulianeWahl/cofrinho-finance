import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

import { api, ApiError, erroDoCampo } from '../api/client'
import type { LoginResponse, Mensagem, ModoCadastro } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { BotaoGoogle, Ou } from '../components/auth/BotaoGoogle'
import { CampoSenha } from '../components/auth/CampoSenha'
import { CodigoInput } from '../components/auth/CodigoInput'
import { IconCheck, IconChevronLeft, IconEye, IconTrendUp } from '../components/icons'
import { CatMark } from '../components/Logo'
import { Mascote } from '../components/Mascote'
import { Button, ErrorState, Field, Skeleton, TextInput } from '../components/ui'
import { medirSenha } from '../lib/senha'
import { contagem, erroEmail, LIMITES } from '../lib/limites'

type Tela =
  | { nome: 'entrar'; email?: string; aviso?: string }
  | { nome: 'cadastro'; convite: string | null }
  | { nome: 'confirmar'; email: string; aviso: string }
  | { nome: 'esqueci'; email: string }
  | { nome: 'nova-senha'; email: string; aviso: string }

/** O link de convite é /cadastro?convite=...; qualquer outro endereço abre o "Entrar". */
function telaInicial(): Tela {
  const q = new URLSearchParams(window.location.search)
  const convite = q.get('convite')
  if (window.location.pathname.replace(/\/+$/, '') === '/cadastro' || convite) return { nome: 'cadastro', convite }
  return { nome: 'entrar' }
}

/** Entrar, criar conta, confirmar o e-mail e criar senha nova: tudo antes do login. */
export function LoginPage() {
  const [tela, setTelaBruta] = useState<Tela>(telaInicial)
  const titulo = useRef<HTMLHeadingElement>(null)
  const primeira = useRef(true)

  const setTela = (t: Tela) => {
    // saiu do link de convite: o endereço volta a ser o do app
    if (t.nome !== 'cadastro' && window.location.pathname !== '/') window.history.replaceState(null, '', '/')
    setTelaBruta(t)
  }

  // a cada troca de etapa, o foco vai para o título novo (leitor de tela e teclado acompanham)
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false
      return
    }
    titulo.current?.focus()
  }, [tela.nome])

  const cabecalho: Record<Tela['nome'], { titulo: string; sub: string }> = {
    entrar: { titulo: 'Que bom te ver de novo', sub: 'Acesse sua conta e continue no controle das suas finanças.' },
    cadastro: { titulo: 'Criar conta', sub: 'Seus dados ficam só com você.' },
    confirmar: { titulo: 'Confirme seu e-mail', sub: 'Falta só o código que chegou no seu e-mail.' },
    esqueci: { titulo: 'Esqueceu a senha?', sub: 'Mandamos um código para você criar outra.' },
    'nova-senha': { titulo: 'Senha nova', sub: 'Digite o código do e-mail e escolha a senha nova.' },
  }
  const c = cabecalho[tela.nome]

  return (
    <main className="min-h-dvh bg-bg lg:grid lg:grid-cols-2">
      <Vitrine />
      <div className="flex min-h-dvh items-center justify-center px-4 py-10 lg:border-l lg:border-border lg:px-16">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center lg:items-start lg:text-left">
            <Mascote tamanho={88} className="mb-4 size-22 lg:hidden" prioridade />
            <h1 ref={titulo} tabIndex={-1} className="text-h1 outline-none lg:text-display">
              {c.titulo}
            </h1>
            <p className="mt-2 text-body text-text-muted">{c.sub}</p>
          </div>

          {tela.nome === 'entrar' && <Entrar tela={tela} ir={setTela} />}
          {tela.nome === 'cadastro' && <Cadastro convite={tela.convite} ir={setTela} />}
          {tela.nome === 'confirmar' && <Confirmar tela={tela} ir={setTela} />}
          {tela.nome === 'esqueci' && <Esqueci email={tela.email} ir={setTela} />}
          {tela.nome === 'nova-senha' && <NovaSenha tela={tela} ir={setTela} />}

          <p className="mt-10 text-center text-caption text-text-subtle lg:text-left">BRL, EUR e USD · seus dados ficam no seu servidor</p>
        </div>
      </div>
    </main>
  )
}

/**
 * Lado esquerdo do login no computador: marca, slogan e um cartão de exemplo com dados
 * FICTÍCIOS fixos (nunca os da pessoa). É só ilustração: o leitor de tela pula.
 */
function Vitrine() {
  return (
    <aside aria-hidden className="hidden min-h-dvh flex-col justify-center gap-16 px-16 py-12 lg:flex">
      <span className="flex items-center gap-2.5">
        <CatMark className="size-9" />
        <span className="text-title font-extrabold tracking-tight">Cofrinho</span>
      </span>
      <p className="text-hero">
        O cofrinho não julga.
        <br />
        <span className="text-brand-text">Só mostra.</span>
      </p>
      <div className="relative w-80 -rotate-3 rounded-card border border-border fundo-card p-6 shadow-overlay">
        <Mascote tamanho={88} className="absolute -top-12 right-4 size-22" />
        <p className="flex items-center gap-2 text-caption text-text-muted">
          Saldo total <IconEye className="size-4" />
        </p>
        <p className="mt-1 text-h1 tabular-nums">R$ 12.430,00</p>
        <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-positive-soft px-2.5 py-1 text-caption text-positive">
          <IconTrendUp className="size-3.5" /> +5,2% no mês
        </span>
        <svg viewBox="0 0 240 64" className="mt-4 h-16 w-full" preserveAspectRatio="none">
          <path d="M0 52 C 30 50, 45 38, 70 42 S 110 56, 135 40 S 175 30, 195 24 S 225 8, 240 6 L 240 64 L 0 64 Z" className="fill-brand-soft" />
          <path d="M0 52 C 30 50, 45 38, 70 42 S 110 56, 135 40 S 175 30, 195 24 S 225 8, 240 6" className="fill-none stroke-chart-brand" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </div>
    </aside>
  )
}

type Ir = (t: Tela) => void

function useModoCadastro() {
  return useQuery({
    queryKey: ['modo-cadastro'],
    queryFn: () => api<{ modo: ModoCadastro; googleClientId: string | null }>('/auth/cadastro', { auth: false }),
    staleTime: Infinity,
  })
}

/** Aviso verde no topo do formulário (ex.: "Senha nova salva."). */
function Aviso({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex gap-2 rounded-control bg-positive-soft px-3 py-2.5 text-body text-positive">
      <IconCheck className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  )
}

/** Link com cara de link, mas é botão (troca de etapa, não de página). */
function LinkBotao({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="hit-44 rounded-badge text-body font-semibold text-brand-text underline-offset-4 hover:underline"
    >
      {children}
    </button>
  )
}

function Voltar({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="hit-44 inline-flex items-center gap-1 rounded-badge text-body font-semibold text-text-muted hover:text-text"
    >
      <IconChevronLeft className="size-4" /> Voltar para o Entrar
    </button>
  )
}

// ------------------------------------------------------------------ entrar

function Entrar({ tela, ir }: { tela: Extract<Tela, { nome: 'entrar' }>; ir: Ir }) {
  const { login } = useAuth()
  const modo = useModoCadastro()
  const [email, setEmail] = useState(tela.email ?? '')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<Error | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      await login(email, senha)
    } catch (err) {
      if (err instanceof ApiError && err.codigo === 'EMAIL_NAO_CONFIRMADO') {
        ir({ nome: 'confirmar', email: email.trim(), aviso: err.message })
        return
      }
      setErro(err instanceof Error ? err : new Error('Não deu para entrar.'))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {tela.aviso && <Aviso>{tela.aviso}</Aviso>}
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
      <div className="space-y-1">
        <CampoSenha label="Senha" autoComplete="current-password" required value={senha} onChange={setSenha} />
        <div className="flex justify-end">
          <LinkBotao onClick={() => ir({ nome: 'esqueci', email: email.trim() })}>Esqueceu a senha?</LinkBotao>
        </div>
      </div>

      {erro && <ErrorState error={erro} />}

      <Button type="submit" variant="primary" size="lg" loading={enviando} className="w-full">
        {enviando ? 'Abrindo o cofrinho…' : 'Entrar'}
      </Button>

      {modo.data?.googleClientId && (
        <>
          <Ou />
          <BotaoGoogle clientId={modo.data.googleClientId} texto="signin_with" />
        </>
      )}

      {modo.isPending ? (
        <Skeleton className="mx-auto h-5 w-40" />
      ) : modo.data?.modo === 'ABERTO' ? (
        <p className="text-center text-body text-text-muted">
          Ainda não tem conta? <LinkBotao onClick={() => ir({ nome: 'cadastro', convite: null })}>Criar conta</LinkBotao>
        </p>
      ) : modo.data?.modo === 'CONVITE' ? (
        <p className="text-center text-caption text-text-muted">
          Para criar uma conta aqui, peça um convite a quem cuida deste cofrinho.
        </p>
      ) : null}
      <p className="text-center text-caption text-text-muted">
        <a href="#/privacidade" className="font-semibold text-text-muted underline-offset-2 hover:text-text hover:underline">
          Privacidade
        </a>
      </p>
    </form>
  )
}

// ------------------------------------------------------------------ criar conta

function Cadastro({ convite, ir }: { convite: string | null; ir: Ir }) {
  const modo = useModoCadastro()
  const conviteInfo = useQuery({
    queryKey: ['convite', convite],
    queryFn: () => api<{ email: string | null }>(`/convites/${encodeURIComponent(convite ?? '')}`, { auth: false }),
    enabled: !!convite,
    retry: false,
  })
  const [nome, setNome] = useState('')
  const [emailDigitado, setEmail] = useState<string | null>(null)
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<Error | null>(null)
  const [enviando, setEnviando] = useState(false)

  const emailDoConvite = conviteInfo.data?.email ?? null
  const email = emailDoConvite ?? emailDigitado ?? ''
  const forca = medirSenha(senha, email)

  if (modo.isPending || (convite && conviteInfo.isPending)) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    )
  }

  const precisaConvite = modo.data?.modo === 'CONVITE'
  const bloqueio =
    modo.data?.modo === 'FECHADO'
      ? 'O cadastro está fechado neste cofrinho.'
      : precisaConvite && !convite
        ? 'Para criar uma conta neste cofrinho, você precisa do link de convite de quem cuida dele.'
        : precisaConvite && conviteInfo.isError
          ? conviteInfo.error.message
          : null
  if (bloqueio) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-control bg-fill px-4 py-3 text-body text-text-muted">
          {bloqueio}
        </p>
        <Voltar onClick={() => ir({ nome: 'entrar' })} />
      </div>
    )
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (erroEmail(email)) return
    if (!forca.aceita) {
      setErro(new Error(forca.dica ?? 'Escolha uma senha mais forte.'))
      return
    }
    setErro(null)
    setEnviando(true)
    try {
      const r = await api<Mensagem>('/auth/cadastro', {
        method: 'POST',
        auth: false,
        body: { nome: nome.trim(), email: email.trim(), senha, convite: precisaConvite ? convite : null },
      })
      ir({ nome: 'confirmar', email: email.trim(), aviso: r.mensagem })
    } catch (err) {
      setErro(err instanceof Error ? err : new Error('Não deu para criar a conta.'))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {precisaConvite && <Aviso>Convite aceito. É só preencher.</Aviso>}
      <Field label="Seu nome" hint={contagem(nome, LIMITES.nome) ?? 'Como o Cofrinho vai te chamar.'} error={erroDoCampo(erro, 'nome')}>
        <TextInput required maxLength={LIMITES.nome} autoComplete="name" autoFocus value={nome} onChange={(e) => setNome(e.target.value)} />
      </Field>
      <Field
        label="E-mail"
        hint={emailDoConvite ? 'O convite é para este e-mail.' : undefined}
        error={erroEmail(email) ?? erroDoCampo(erro, 'email')}
      >
        <TextInput
          type="email"
          required
          maxLength={LIMITES.email}
          aria-invalid={!!erroEmail(email)}
          autoComplete="email"
          value={email}
          readOnly={!!emailDoConvite}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>
      <CampoSenha label="Senha" autoComplete="new-password" required medir email={email} value={senha} onChange={setSenha} />

      {erro && <ErrorState error={erro} />}

      <Button type="submit" variant="primary" size="lg" loading={enviando} className="w-full">
        {enviando ? 'Criando…' : 'Criar conta'}
      </Button>
      {modo.data?.googleClientId && (
        <>
          <Ou />
          <BotaoGoogle
            clientId={modo.data.googleClientId}
            texto="signup_with"
            convite={precisaConvite ? convite : null}
          />
        </>
      )}
      <p className="text-center text-caption text-text-muted">
        O que fica guardado e o que não é medido está na{' '}
        <a href="#/privacidade" className="font-semibold text-brand-text underline-offset-2 hover:underline">
          política de privacidade
        </a>
        .
      </p>
      <Voltar onClick={() => ir({ nome: 'entrar' })} />
    </form>
  )
}

// ------------------------------------------------------------------ código por e-mail

const ESPERA_REENVIO = 60

/** "Reenviar código" com contagem de 60 s (o servidor também só manda um por minuto). */
function Reenviar({ email, rota }: { email: string; rota: '/auth/reenviar-codigo' | '/auth/esqueci-senha' }) {
  const [faltam, setFaltam] = useState(ESPERA_REENVIO)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    if (faltam <= 0) return
    const id = window.setTimeout(() => setFaltam((s) => s - 1), 1000)
    return () => window.clearTimeout(id)
  }, [faltam])

  async function reenviar() {
    setFaltam(ESPERA_REENVIO)
    try {
      const r = await api<Mensagem>(rota, { method: 'POST', auth: false, body: { email } })
      setMsg(r.mensagem)
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Não deu para reenviar.')
    }
  }

  return (
    <div className="text-center text-body text-text-muted">
      {faltam > 0 ? (
        <p>
          Não chegou? Dá para pedir outro em <span className="tabular-nums">{faltam}</span> s.
        </p>
      ) : (
        <p>
          Não chegou? Olhe o spam ou <LinkBotao onClick={() => void reenviar()}>reenvie o código</LinkBotao>.
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {msg ?? ''}
      </p>
    </div>
  )
}

function Confirmar({ tela, ir }: { tela: Extract<Tela, { nome: 'confirmar' }>; ir: Ir }) {
  const { entrar } = useAuth()
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState<Error | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function confirmar(c: string) {
    if (c.length !== 6 || enviando) return
    setErro(null)
    setEnviando(true)
    try {
      entrar(await api<LoginResponse>('/auth/confirmar-email', { method: 'POST', auth: false, body: { email: tela.email, codigo: c } }))
    } catch (err) {
      setErro(err instanceof Error ? err : new Error('Não deu para confirmar.'))
      setCodigo('')
      setEnviando(false)
    }
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        void confirmar(codigo)
      }}
    >
      <Aviso>{tela.aviso}</Aviso>
      <p className="text-body text-text-muted">
        Enviado para <b className="text-text">{tela.email}</b>. Vale por 10 minutos.
      </p>
      <CodigoInput value={codigo} onChange={setCodigo} onCompleto={(c) => void confirmar(c)} disabled={enviando} autoFocus />
      {erro && <ErrorState error={erro} />}
      <Button type="submit" variant="primary" size="lg" loading={enviando} disabled={codigo.length !== 6} className="w-full">
        {enviando ? 'Conferindo…' : 'Confirmar'}
      </Button>
      <Reenviar email={tela.email} rota="/auth/reenviar-codigo" />
      <Voltar onClick={() => ir({ nome: 'entrar', email: tela.email })} />
    </form>
  )
}

// ------------------------------------------------------------------ esqueci a senha

function Esqueci({ email: inicial, ir }: { email: string; ir: Ir }) {
  const [email, setEmail] = useState(inicial)
  const [erro, setErro] = useState<Error | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      const r = await api<Mensagem>('/auth/esqueci-senha', { method: 'POST', auth: false, body: { email: email.trim() } })
      ir({ nome: 'nova-senha', email: email.trim(), aviso: r.mensagem })
    } catch (err) {
      setErro(err instanceof Error ? err : new Error('Não deu para enviar o código.'))
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="E-mail da sua conta" error={erroEmail(email)}>
        <TextInput type="email" required maxLength={LIMITES.email} autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      {erro && <ErrorState error={erro} />}
      <Button type="submit" variant="primary" size="lg" loading={enviando} className="w-full">
        {enviando ? 'Enviando…' : 'Enviar código'}
      </Button>
      <Voltar onClick={() => ir({ nome: 'entrar', email: email.trim() })} />
    </form>
  )
}

function NovaSenha({ tela, ir }: { tela: Extract<Tela, { nome: 'nova-senha' }>; ir: Ir }) {
  const [codigo, setCodigo] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<Error | null>(null)
  const [enviando, setEnviando] = useState(false)
  const forca = medirSenha(senha, tela.email)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (codigo.length !== 6) {
      setErro(new Error('Digite os 6 dígitos do código.'))
      return
    }
    if (!forca.aceita) {
      setErro(new Error(forca.dica ?? 'Escolha uma senha mais forte.'))
      return
    }
    setErro(null)
    setEnviando(true)
    try {
      const r = await api<Mensagem>('/auth/redefinir-senha', {
        method: 'POST',
        auth: false,
        body: { email: tela.email, codigo, senha },
      })
      ir({ nome: 'entrar', email: tela.email, aviso: r.mensagem })
    } catch (err) {
      setErro(err instanceof Error ? err : new Error('Não deu para salvar a senha.'))
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Aviso>{tela.aviso}</Aviso>
      <div className="space-y-1.5">
        <p className="text-caption font-semibold text-text-muted">Código do e-mail</p>
        <CodigoInput value={codigo} onChange={setCodigo} autoFocus />
      </div>
      <CampoSenha label="Senha nova" autoComplete="new-password" required medir email={tela.email} value={senha} onChange={setSenha} />
      {erro && <ErrorState error={erro} />}
      <Button type="submit" variant="primary" size="lg" loading={enviando} className="w-full">
        {enviando ? 'Salvando…' : 'Salvar senha nova'}
      </Button>
      <Reenviar email={tela.email} rota="/auth/esqueci-senha" />
      <Voltar onClick={() => ir({ nome: 'entrar', email: tela.email })} />
    </form>
  )
}
