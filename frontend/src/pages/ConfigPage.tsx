import { useState } from 'react'
import type { ComponentType, SVGProps } from 'react'

import { useApiMutation, useMe } from '../api/hooks'
import type { Account, Moeda, TipoConta } from '../api/types'
import { useScope } from '../app/scope'
import { useAuth } from '../auth/AuthContext'
import { ThemeToggle } from '../components/fancy/ThemeToggle'
import { ConfirmDialog, Dialog, DialogForm, Field, TextInput } from '../components/forms'
import {
  IconBank,
  IconChat,
  IconLogout,
  IconPalette,
  IconPlus,
  IconTag,
  IconUser,
  IconWallet,
} from '../components/icons'
import { Badge, Button, Card, ErrorMessage, inputClass, PageHeader } from '../components/ui'
import { formatMoney, parseMoney } from '../lib/money'
import { href, replaceQuery, useRouteQuery } from '../lib/router'
import { useTheme } from '../lib/theme'
import { CategoriesPage } from './CategoriesPage'
import { ImportPage } from './ImportPage'

type Secao = 'perfil' | 'aparencia' | 'contas' | 'categorias' | 'importar' | 'telegram'

const SECOES: { id: Secao; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { id: 'perfil', label: 'Perfil', icon: IconUser },
  { id: 'aparencia', label: 'Aparência', icon: IconPalette },
  { id: 'contas', label: 'Contas e cartões', icon: IconWallet },
  { id: 'categorias', label: 'Categorias', icon: IconTag },
  { id: 'importar', label: 'Importar e bancos', icon: IconBank },
  { id: 'telegram', label: 'Bot do Telegram', icon: IconChat },
]

export function ConfigPage() {
  const q = useRouteQuery()
  const pedida = q.get('secao')
  const secao: Secao = SECOES.some((s) => s.id === pedida) ? (pedida as Secao) : 'perfil'

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-[28px]">Configurações</h1>
        <nav
          aria-label="Seções"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0"
        >
          {SECOES.map((s) => {
            const ativa = s.id === secao
            return (
              <a
                key={s.id}
                href={href('/config', { secao: s.id })}
                aria-current={ativa ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-2.5 rounded-full px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors lg:rounded-xl ${
                  ativa ? 'bg-surface-2 text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink'
                }`}
              >
                <s.icon className={`size-4 shrink-0 ${ativa ? 'text-brand' : ''}`} />
                {s.label}
              </a>
            )
          })}
        </nav>
      </div>

      <div className="min-w-0 space-y-5">
        {secao === 'perfil' && <Perfil />}
        {secao === 'aparencia' && <Aparencia />}
        {secao === 'contas' && <Contas key={q.get('nova') ?? ''} abrirNova={q.get('nova') === '1'} />}
        {secao === 'categorias' && <CategoriesPage />}
        {secao === 'importar' && <ImportPage />}
        {secao === 'telegram' && <Telegram />}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- perfil

function Perfil() {
  const me = useMe(true)
  const { logout } = useAuth()
  const [nome, setNome] = useState<string | null>(null)
  const salvar = useApiMutation<{ nome: string }>('PATCH', () => '/auth/me')
  const valor = nome ?? me.data?.nome ?? ''
  const mudou = nome !== null && nome.trim() !== '' && nome.trim() !== me.data?.nome

  return (
    <>
      <PageHeader title="Perfil" subtitle="Como o cofrinho te chama." />
      <Card>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (mudou) salvar.mutate({ nome: valor.trim() }, { onSuccess: () => setNome(null) })
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome">
              <TextInput required maxLength={100} value={valor} onChange={(e) => setNome(e.target.value)} />
            </Field>
            <Field label="E-mail de acesso" hint="O e-mail e a senha ficam no arquivo .env do servidor.">
              <TextInput value={me.data?.email ?? ''} readOnly disabled />
            </Field>
          </div>
          {salvar.error ? <ErrorMessage error={salvar.error} /> : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button onClick={logout}>
              <IconLogout className="size-4" /> Sair
            </Button>
            <div className="flex items-center gap-3">
              {salvar.isSuccess && !mudou && <span className="text-xs text-positive">Salvo ✓</span>}
              <Button type="submit" variant="primary" disabled={!mudou || salvar.isPending}>
                {salvar.isPending ? 'Salvando…' : 'Salvar'}
              </Button>
            </div>
          </div>
        </form>
      </Card>
    </>
  )
}

// ------------------------------------------------------------- aparência

function Aparencia() {
  const { resolved } = useTheme()
  return (
    <>
      <PageHeader title="Aparência" subtitle="Claro ou all black. Fica salvo neste navegador." />
      <Card>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold">Tema {resolved === 'dark' ? 'escuro' : 'claro'}</p>
            <p className="text-xs text-muted">Toque no interruptor para trocar.</p>
          </div>
          <ThemeToggle />
        </div>
      </Card>
    </>
  )
}

// ---------------------------------------------------------------- contas

const TIPO_NOME: Record<TipoConta, string> = {
  CORRENTE: 'Conta corrente',
  POUPANCA: 'Poupança',
  CARTEIRA: 'Carteira',
  CARTAO: 'Cartão de crédito',
}

function Contas({ abrirNova }: { abrirNova: boolean }) {
  const { accounts } = useScope()
  const [editando, setEditando] = useState<Account | null>(null)
  const [apagando, setApagando] = useState<Account | null>(null)
  const [nova, setNova] = useState(abrirNova)
  const apagar = useApiMutation<{ id: number }>('DELETE', (b) => `/accounts/${b.id}`)

  const fecharNova = () => {
    setNova(false)
    if (abrirNova) replaceQuery({ secao: 'contas' })
  }

  return (
    <>
      <PageHeader
        title="Contas e cartões"
        subtitle="Crie, renomeie ou ajuste saldo inicial, limite e datas da fatura."
        actions={
          <Button variant="primary" onClick={() => setNova(true)}>
            <IconPlus className="size-4" /> Nova conta
          </Button>
        }
      />
      <Card>
        {accounts.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma conta ainda. Crie a primeira aqui ou pelo bot.</p>
        ) : (
          <ul className="divide-y divide-line">
            {accounts.map((a) => (
              <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                <span className="min-w-0">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm font-semibold">{a.nome}</span>
                    <span className="shrink-0">
                      <Badge tone={a.tipo === 'CARTAO' ? 'brand' : 'neutral'}>{TIPO_NOME[a.tipo]}</Badge>
                    </span>
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {[a.instituicao, a.moeda, a.tipo === 'CARTAO' && `fecha dia ${a.diaFechamento}, vence dia ${a.diaVencimento}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <span className={`text-sm font-semibold tabular-nums ${a.saldoAtual < 0 ? 'text-negative' : ''}`}>
                  {formatMoney(a.saldoAtual, a.moeda)}
                </span>
                <span className="col-span-2 -ml-3 flex gap-1 sm:col-span-1 sm:ml-0">
                  <Button variant="ghost" onClick={() => setEditando(a)}>
                    Editar
                  </Button>
                  <Button variant="ghost" className="text-negative!" onClick={() => setApagando(a)}>
                    Excluir
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Dialog open={nova} title="Nova conta" onClose={fecharNova}>
        <AccountForm onDone={fecharNova} />
      </Dialog>
      <Dialog open={editando !== null} title={`Editar ${editando?.nome ?? ''}`} onClose={() => setEditando(null)}>
        {editando && <AccountForm key={editando.id} conta={editando} onDone={() => setEditando(null)} />}
      </Dialog>
      <ConfirmDialog
        open={apagando !== null}
        title={`Excluir ${apagando?.nome ?? ''}?`}
        pending={apagar.isPending}
        error={apagar.error}
        onClose={() => {
          setApagando(null)
          apagar.reset()
        }}
        onConfirm={() => apagando && apagar.mutate({ id: apagando.id }, { onSuccess: () => setApagando(null) })}
      >
        Isso apaga a conta <b className="text-ink">e todos os lançamentos, parcelamentos e assinaturas dela</b>. As
        transferências com outras contas também somem dos dois lados. Não dá para desfazer.
      </ConfirmDialog>
    </>
  )
}

function AccountForm({ conta, onDone }: { conta?: Account; onDone: () => void }) {
  const { moedas } = useScope()
  const editar = conta !== undefined
  const [nome, setNome] = useState(conta?.nome ?? '')
  const [instituicao, setInstituicao] = useState(conta?.instituicao ?? '')
  const [moeda, setMoeda] = useState<Moeda>(conta?.moeda ?? 'BRL')
  const [tipo, setTipo] = useState<TipoConta>(conta?.tipo ?? 'CORRENTE')
  const cartao = tipo === 'CARTAO'
  const br = (n: number | null | undefined) => (n == null ? '' : String(cartao ? -n : n).replace('.', ','))
  const [saldo, setSaldo] = useState(br(conta?.saldoInicial))
  const [limite, setLimite] = useState(conta?.limite != null ? String(conta.limite).replace('.', ',') : '')
  const [fecha, setFecha] = useState(conta?.diaFechamento ? String(conta.diaFechamento) : '')
  const [vence, setVence] = useState(conta?.diaVencimento ? String(conta.diaVencimento) : '')
  const salvar = useApiMutation<object>(editar ? 'PUT' : 'POST', () => (editar ? `/accounts/${conta.id}` : '/accounts'))

  // saldo pode ser negativo (cheque especial); no cartão é "quanto já deve"
  const negativo = saldo.trim().startsWith('-')
  const saldoNum = saldo.trim() === '' ? 0 : parseMoney(saldo.replace('-', ''))
  const lim = parseMoney(limite)
  const dia = (s: string) => (/^\d{1,2}$/.test(s) && +s >= 1 && +s <= 31 ? +s : null)
  const invalido =
    saldoNum === null || (cartao && (lim === null || dia(fecha) === null || dia(vence) === null))

  // trocar entre cartão e conta comum não é permitido depois de criada
  const tiposPermitidos = (Object.keys(TIPO_NOME) as TipoConta[]).filter(
    (t) => !editar || (t === 'CARTAO') === (conta.tipo === 'CARTAO'),
  )

  return (
    <DialogForm
      submitLabel={editar ? 'Salvar' : 'Criar conta'}
      pending={salvar.isPending}
      error={
        salvar.error ??
        (invalido && (saldo || limite || fecha || vence)
          ? new Error(cartao ? 'Confira limite e dias (1 a 31).' : 'Confira o saldo.')
          : null)
      }
      onCancel={onDone}
      onSubmit={() => {
        if (invalido || saldoNum === null) return
        const valorSaldo = cartao ? -saldoNum : negativo ? -saldoNum : saldoNum
        salvar.mutate(
          {
            nome: nome.trim(),
            instituicao: instituicao.trim() || null,
            moeda,
            tipo,
            saldoInicial: valorSaldo,
            limite: cartao ? lim : null,
            diaFechamento: cartao ? dia(fecha) : null,
            diaVencimento: cartao ? dia(vence) : null,
          },
          { onSuccess: onDone },
        )
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nome">
          <TextInput required maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nubank" />
        </Field>
        <Field label="Banco">
          <TextInput maxLength={60} value={instituicao} onChange={(e) => setInstituicao(e.target.value)} placeholder="Nu Pagamentos" />
        </Field>
        <Field label="Tipo">
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoConta)} className={`${inputClass} h-10`}>
            {tiposPermitidos.map((t) => (
              <option key={t} value={t}>
                {TIPO_NOME[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Moeda" hint={editar ? 'Não muda depois de criada.' : undefined}>
          <select
            value={moeda}
            disabled={editar}
            onChange={(e) => setMoeda(e.target.value as Moeda)}
            className={`${inputClass} h-10`}
          >
            {[...new Set<Moeda>(['BRL', 'EUR', ...moedas])].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field
        label={cartao ? 'Quanto já devia ao começar' : 'Saldo inicial'}
        hint={cartao ? 'Fatura em aberto antes de usar o cofrinho.' : 'Saldo antes do primeiro lançamento (use - se negativo).'}
      >
        <TextInput inputMode="decimal" value={saldo} onChange={(e) => setSaldo(e.target.value)} placeholder="0,00" />
      </Field>
      {cartao && (
        <div className="grid grid-cols-3 gap-3">
          <Field label="Limite">
            <TextInput required inputMode="decimal" value={limite} onChange={(e) => setLimite(e.target.value)} placeholder="5.000,00" />
          </Field>
          <Field label="Fecha dia">
            <TextInput required inputMode="numeric" value={fecha} onChange={(e) => setFecha(e.target.value)} placeholder="3" />
          </Field>
          <Field label="Vence dia">
            <TextInput required inputMode="numeric" value={vence} onChange={(e) => setVence(e.target.value)} placeholder="10" />
          </Field>
        </div>
      )}
    </DialogForm>
  )
}

// -------------------------------------------------------------- telegram

const COMANDOS: [string, string][] = [
  ['/gasto 25,90 Mercado feira', 'registra uma despesa (use @conta para outra conta)'],
  ['/entrada 3000 Salário', 'registra uma receita'],
  ['/parcelado 1200 10x Eletrônicos fone', 'compra parcelada no cartão'],
  ['/desfazer', 'apaga o último lançamento feito pelo bot'],
  ['/resumo [mês]', 'entradas, saídas e destaque do mês'],
  ['/fatura [@cartão]', 'faturas dos cartões'],
  ['/assinaturas', 'assinaturas ativas e próximas cobranças'],
  ['/sincronizar', 'busca os lançamentos dos bancos conectados'],
  ['/contas', 'contas e saldo atual'],
  ['/add_conta Wise EUR', 'cria uma conta'],
  ['/categorias', 'lista as categorias'],
  ['/add_categoria Pets despesa', 'cria uma categoria'],
]

function Telegram() {
  return (
    <>
      <PageHeader title="Bot do Telegram" subtitle="Lance gastos pelo celular sem abrir o app." />
      <Card>
        <ul className="divide-y divide-line">
          {COMANDOS.map(([cmd, desc]) => (
            <li key={cmd} className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:gap-4">
              <code className="shrink-0 text-sm font-semibold text-brand sm:w-72">{cmd}</code>
              <span className="text-sm text-muted">{desc}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
