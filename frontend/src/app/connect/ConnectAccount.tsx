import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import { api } from '../../api/client'
import { useOpenFinance, useSyncConnection } from '../../api/hooks'
import type { Account, ConexaoBancaria, ContaBanco, OpenFinanceStatus } from '../../api/types'
import { AccountForm } from '../../components/accounts/AccountForm'
import { IconBank, IconCard, IconChevronLeft, IconChevronRight, IconPencil, IconWallet } from '../../components/icons'
import { Button, Dialog, ErrorState, Field, inputClass, Spinner, TextInput, useToast } from '../../components/ui'
import { formatMoney, parseMoney } from '../../lib/money'
import { useScope } from '../scope'
import { combina, moedaDe, nomeNovo, sugerirDestinos } from './destinos'
import type { Destino } from './destinos'
import { carregarWidget } from './pluggy'

type Passo = 'escolher' | 'manual' | 'banco' | 'ligar'
/** Situação do passo "banco": pronto para abrir, buscando token, na janela da Pluggy, salvando, erro. */
type FaseBanco = 'pronto' | 'abrindo' | 'na-pluggy' | 'salvando' | 'erro'

interface ConnectApi {
  /** Abre "Adicionar conta" na tela atual (opcionalmente já num passo). */
  open: (passo?: 'banco' | 'manual') => void
  /** Abre direto a janela da Pluggy para entrar de novo num banco. */
  reconnect: (conexao: ConexaoBancaria) => void
}

const ConnectContext = createContext<ConnectApi | null>(null)

const AVISO_SEM_PLUGGY = 'Conexão com banco indisponível no momento.'

// eslint-disable-next-line react-refresh/only-export-components
export function useConnectAccount(): ConnectApi {
  const ctx = useContext(ConnectContext)
  if (!ctx) throw new Error('useConnectAccount precisa do <ConnectAccountProvider>')
  return ctx
}

/**
 * Um só fluxo de "adicionar conta" para o app inteiro: qualquer botão chama
 * useConnectAccount().open() e o diálogo abre sobre a tela atual, sem trocar de rota.
 */
export function ConnectAccountProvider({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState(false)
  const [passo, setPasso] = useState<Passo>('escolher')
  const [inicio, setInicio] = useState<Passo>('escolher')
  const [reconectando, setReconectando] = useState<ConexaoBancaria | null>(null)
  const [conexao, setConexao] = useState<ConexaoBancaria | null>(null)
  const [fase, setFase] = useState<FaseBanco>('pronto')
  const [erro, setErro] = useState<unknown>(null)
  const of = useOpenFinance()
  const qc = useQueryClient()
  const toast = useToast()
  const sync = useSyncConnection()
  const sandbox = of.data?.includeSandbox

  const fechar = useCallback(() => {
    setAberto(false)
    setPasso('escolher')
    setReconectando(null)
    setConexao(null)
    setFase('pronto')
    setErro(null)
  }, [])

  /** Primeira sincronização em segundo plano; o resultado chega num aviso. */
  const sincronizar = useCallback(
    (c: ConexaoBancaria) =>
      sync.mutate(
        { id: c.id },
        {
          onSuccess: (r) =>
            toast({
              title: r.importadas === 0 ? `${c.banco}: tudo em dia` : `${c.banco}: ${r.importadas} lançamentos importados`,
              description: r.avisos[0],
              tone: 'success',
            }),
          onError: (e) =>
            toast({
              title: `Não consegui sincronizar ${c.banco}`,
              description: e instanceof Error ? e.message : undefined,
              tone: 'error',
            }),
        },
      ),
    [sync, toast],
  )

  const abrirPluggy = useCallback(
    async (alvo: ConexaoBancaria | null) => {
      setErro(null)
      setFase('abrindo')
      try {
        const [{ accessToken }] = await Promise.all([
          api<{ accessToken: string }>('/open-finance/connect-token', {
            method: 'POST',
            body: alvo ? { conexaoId: alvo.id } : {},
          }),
          carregarWidget(),
        ])
        const Widget = window.PluggyConnect
        if (!Widget) throw new Error('A janela da Pluggy não carregou.')

        // a Pluggy tem a própria camada por cima da página: o diálogo sai da frente
        // e só volta quando ela fecha (com a conexão salva ou com o erro)
        let resultado: Promise<ConexaoBancaria> | null = null
        let falha: unknown = null
        setFase('na-pluggy')
        new Widget({
          connectToken: accessToken,
          includeSandbox: sandbox,
          updateItem: alvo?.itemId,
          onSuccess: ({ item }) => {
            resultado = api<ConexaoBancaria>('/open-finance/conexoes', { method: 'POST', body: { itemId: item.id } })
          },
          onError: (e) => {
            falha = new Error(e.message || 'A conexão com o banco falhou.')
          },
          onClose: async () => {
            if (!resultado) {
              setErro(falha)
              setFase(falha ? 'erro' : 'pronto')
              return
            }
            setFase('salvando')
            try {
              const c = await resultado
              await qc.invalidateQueries()
              if (alvo) {
                fechar()
                toast({ title: `${c.banco} reconectado`, description: 'Buscando os lançamentos novos…', tone: 'success' })
                sincronizar(c)
              } else {
                setConexao(c)
                setPasso('ligar')
                setFase('pronto')
              }
            } catch (e) {
              setErro(e)
              setFase('erro')
            }
          },
        }).init()
      } catch (e) {
        setErro(e)
        setFase('erro')
      }
    },
    [sandbox, qc, fechar, toast, sincronizar],
  )

  const value = useMemo<ConnectApi>(
    () => ({
      open: (p) => {
        const primeiro: Passo = p ?? 'escolher'
        setInicio(primeiro)
        setPasso(primeiro)
        setReconectando(null)
        setFase('pronto')
        setErro(null)
        setAberto(true)
      },
      reconnect: (c) => {
        setInicio('banco')
        setPasso('banco')
        setReconectando(c)
        setFase('pronto')
        setErro(null)
        setAberto(true)
      },
    }),
    [],
  )

  const titulo =
    passo === 'manual'
      ? 'Conta manual'
      : passo === 'banco'
        ? reconectando
          ? `Reconectar ${reconectando.banco}`
          : 'Conectar banco'
        : passo === 'ligar'
          ? `Onde cada conta do ${conexao?.banco ?? 'banco'} cai?`
          : 'Adicionar conta'

  const descricao =
    passo === 'escolher'
      ? 'Como esse dinheiro chega no cofrinho?'
      : passo === 'ligar'
        ? 'Escolha a conta do cofrinho que recebe os lançamentos de cada uma.'
        : undefined

  const voltar = inicio === 'escolher' && (passo === 'manual' || passo === 'banco') ? () => setPasso('escolher') : null

  return (
    <ConnectContext.Provider value={value}>
      {children}
      <Dialog
        open={aberto}
        title={titulo}
        description={descricao}
        onClose={fechar}
        suspended={fase === 'na-pluggy'}
      >
        {voltar && fase !== 'salvando' && (
          <button
            type="button"
            onClick={voltar}
            className="hit-44 -mt-2 mb-3 inline-flex h-8 items-center gap-1 rounded-full pr-3 pl-1.5 text-caption font-semibold text-text-muted transition-colors duration-fast hover:bg-fill hover:text-text"
          >
            <IconChevronLeft className="size-4" /> Voltar
          </button>
        )}

        {passo === 'escolher' && <Escolher status={of.data} carregando={of.isPending} onEscolher={setPasso} />}

        {passo === 'manual' && (
          <AccountForm
            cancelLabel={voltar ? 'Voltar' : 'Cancelar'}
            onCancel={voltar ?? fechar}
            onDone={(criada) => {
              fechar()
              toast({
                title: 'Conta criada',
                description: criada ? `${criada.nome} (${criada.moeda}) já aparece nas suas contas.` : undefined,
                tone: 'success',
              })
            }}
          />
        )}

        {passo === 'banco' && (
          <PassoBanco
            fase={fase}
            erro={erro}
            sandbox={of.data?.includeSandbox ?? false}
            reconectando={reconectando}
            onAbrir={() => void abrirPluggy(reconectando)}
          />
        )}

        {passo === 'ligar' && conexao && (
          <PassoLigar
            conexao={conexao}
            emUso={contasEmUso(of.data, conexao.id)}
            onDepois={fechar}
            onConcluir={(ligadas) => {
              fechar()
              if (ligadas === 0) {
                toast({
                  title: `${conexao.banco} conectado`,
                  description: 'Nenhuma conta ligada ainda: ligue em Configurações > Importar e bancos.',
                  tone: 'info',
                })
                return
              }
              toast({ title: 'Conta conectada', description: `Buscando os lançamentos do ${conexao.banco}…`, tone: 'success' })
              sincronizar(conexao)
            }}
          />
        )}
      </Dialog>
    </ConnectContext.Provider>
  )
}

/** Contas do cofrinho que já recebem lançamentos de OUTRA conexão. */
function contasEmUso(of: OpenFinanceStatus | undefined, exceto: number): Set<number> {
  const s = new Set<number>()
  for (const c of of?.conexoes ?? []) {
    if (c.id === exceto) continue
    for (const a of c.contas) if (a.accountId !== null) s.add(a.accountId)
  }
  return s
}

// ---------------------------------------------------------------- passo 1

function Escolher({
  status,
  carregando,
  onEscolher,
}: {
  status: OpenFinanceStatus | undefined
  carregando: boolean
  onEscolher: (p: Passo) => void
}) {
  const semPluggy = !carregando && !status?.configurado
  // para quem usa, uma frase simples; o detalhe de configuração fica só no console em modo dev
  useEffect(() => {
    if (semPluggy && import.meta.env.DEV) {
      console.info('[cofrinho] Conexão com banco desligada: preencha PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET no .env do servidor.')
    }
  }, [semPluggy])
  return (
    <ul className="grid gap-3">
      <li>
        <Opcao
          icon={IconBank}
          titulo="Conectar banco (Open Finance)"
          texto="Os lançamentos chegam sozinhos. Você entra no banco pela janela segura da Pluggy; o cofrinho nunca vê sua senha."
          aviso={
            carregando
              ? 'Verificando se a conexão com bancos está ativa…'
              : semPluggy
                ? AVISO_SEM_PLUGGY
                : undefined
          }
          disabled={carregando || semPluggy}
          autoFocus={!semPluggy && !carregando}
          onClick={() => onEscolher('banco')}
        />
      </li>
      <li>
        <Opcao
          icon={IconPencil}
          titulo="Conta manual"
          texto="Nubank, Wise, poupança, carteira… em reais ou euros. Você lança pelo bot ou importa o extrato (OFX)."
          autoFocus={semPluggy}
          onClick={() => onEscolher('manual')}
        />
      </li>
    </ul>
  )
}

function Opcao({
  icon: Icon,
  titulo,
  texto,
  aviso,
  disabled = false,
  autoFocus = false,
  onClick,
}: {
  icon: typeof IconBank
  titulo: string
  texto: string
  aviso?: string
  disabled?: boolean
  autoFocus?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      autoFocus={autoFocus}
      className="group flex w-full items-start gap-4 rounded-card border border-border bg-surface p-4 text-left transition-colors duration-fast hover:border-border-strong hover:bg-fill disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:bg-surface"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand-text group-disabled:bg-fill group-disabled:text-text-subtle">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-title group-disabled:text-text-muted">{titulo}</span>
        <span className="mt-1 block text-body text-text-muted">{texto}</span>
        {aviso && <span className="mt-2 block text-caption text-text-subtle">{aviso}</span>}
      </span>
      <IconChevronRight className="mt-3 size-5 text-text-subtle group-disabled:hidden" />
    </button>
  )
}

// ---------------------------------------------------------------- passo 2 (banco)

function PassoBanco({
  fase,
  erro,
  sandbox,
  reconectando,
  onAbrir,
}: {
  fase: FaseBanco
  erro: unknown
  sandbox: boolean
  reconectando: ConexaoBancaria | null
  onAbrir: () => void
}) {
  if (fase === 'salvando') {
    return (
      <div className="py-6">
        <Spinner label="Salvando a conexão e buscando as contas do banco…" />
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <ul className="space-y-2 text-body text-text-muted">
        <li>
          <strong className="text-text">Login na janela da Pluggy.</strong> O cofrinho não vê nem guarda a sua senha.
        </li>
        <li>
          <strong className="text-text">Depois, você escolhe</strong> qual conta do cofrinho recebe cada conta ou cartão do
          banco.
        </li>
        <li>
          <strong className="text-text">Sem duplicar:</strong> o que você já lançou pelo bot não entra de novo.
        </li>
      </ul>
      {sandbox && (
        <p className="rounded-field bg-info-soft px-3 py-2 text-caption text-info">
          Modo de teste ligado: escolha <strong>Pluggy Bank</strong> e entre com <code>user-ok</code> /{' '}
          <code>password-ok</code>.
        </p>
      )}
      {fase === 'erro' ? (
        <ErrorState error={erro} onRetry={onAbrir} />
      ) : (
        <div className="flex justify-end">
          <Button variant="primary" loading={fase === 'abrindo'} onClick={onAbrir} autoFocus>
            {fase === 'abrindo'
              ? 'Abrindo a janela segura…'
              : reconectando
                ? `Entrar no ${reconectando.banco}`
                : 'Continuar na Pluggy'}
          </Button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- passo 3 (ligar)

interface DadosCartao {
  limite: string
  fecha: string
  vence: string
}

function PassoLigar({
  conexao,
  emUso,
  onDepois,
  onConcluir,
}: {
  conexao: ConexaoBancaria
  emUso: Set<number>
  onDepois: () => void
  onConcluir: (ligadas: number) => void
}) {
  const { accounts } = useScope()
  const qc = useQueryClient()
  const [destinos, setDestinos] = useState<Destino[]>(() =>
    sugerirDestinos(conexao.contas, conexao.banco, accounts, emUso),
  )
  const [cartoes, setCartoes] = useState<Record<number, DadosCartao>>({})
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<unknown>(null)
  // contas já criadas numa tentativa anterior (para "tentar de novo" não duplicar)
  const [criadas, setCriadas] = useState<Record<number, number>>({})

  const dia = (s: string) => (/^\d{1,2}$/.test(s) && +s >= 1 && +s <= 31 ? +s : null)
  const faltaCartao = conexao.contas.some((c, i) => {
    if (destinos[i] !== 'nova' || c.tipo !== 'CREDIT' || c.id in criadas) return false
    const d = cartoes[c.id]
    return !d || parseMoney(d.limite) === null || dia(d.fecha) === null || dia(d.vence) === null
  })

  const concluir = async () => {
    setErro(null)
    setSalvando(true)
    const feitas = { ...criadas }
    try {
      let ligadas = 0
      for (const [i, conta] of conexao.contas.entries()) {
        const d = destinos[i]
        let accountId: number | null = null
        if (d === 'nova') {
          accountId = feitas[conta.id] ?? null
          if (accountId === null) {
            const moeda = moedaDe(conta)
            if (moeda === null) {
              // nunca cria a conta em outra moeda nem converte: a pessoa decide
              throw new Error(
                `"${conta.nome}" é em ${conta.moeda}, moeda que o cofrinho ainda não acompanha. Escolha "Não importar esta" para ela.`,
              )
            }
            const cartao = conta.tipo === 'CREDIT'
            const dc = cartoes[conta.id]
            const nova = await api<Account>('/accounts', {
              method: 'POST',
              body: {
                nome: nomeNovo(conta, conexao.banco),
                instituicao: conexao.banco,
                moeda,
                tipo: cartao ? 'CARTAO' : 'CORRENTE',
                saldoInicial: 0,
                limite: cartao ? parseMoney(dc.limite) : null,
                diaFechamento: cartao ? dia(dc.fecha) : null,
                diaVencimento: cartao ? dia(dc.vence) : null,
              },
            })
            accountId = nova.id
            feitas[conta.id] = nova.id
          }
        } else if (d !== 'pular') {
          accountId = Number(d.slice(6))
        }
        if (accountId !== conta.accountId) {
          await api(`/open-finance/contas/${conta.id}`, { method: 'PUT', body: { accountId } })
        }
        if (accountId !== null) ligadas++
      }
      await qc.invalidateQueries()
      onConcluir(ligadas)
    } catch (e) {
      setErro(e)
      setCriadas(feitas)
      await qc.invalidateQueries()
    } finally {
      setSalvando(false)
    }
  }

  if (conexao.contas.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-body text-text-muted">O banco não devolveu nenhuma conta ainda. Tente sincronizar daqui a pouco.</p>
        <div className="flex justify-end">
          <Button variant="primary" onClick={() => onConcluir(0)} autoFocus>
            Entendi
          </Button>
        </div>
      </div>
    )
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (!faltaCartao) void concluir()
      }}
    >
      <ul className="divide-y divide-border rounded-card border border-border">
        {conexao.contas.map((conta, i) => (
          <LinhaConta
            key={conta.id}
            conta={conta}
            banco={conexao.banco}
            destino={destinos[i]}
            opcoes={accounts.filter((a) => combina(conta, a) && (!emUso.has(a.id) || a.id === conta.accountId))}
            autoFocus={i === 0}
            cartao={cartoes[conta.id] ?? { limite: '', fecha: '', vence: '' }}
            precisaCartao={!(conta.id in criadas)}
            onDestino={(d) => setDestinos((xs) => xs.map((x, j) => (j === i ? d : x)))}
            onCartao={(dc) => setCartoes((m) => ({ ...m, [conta.id]: dc }))}
          />
        ))}
      </ul>
      {erro ? <ErrorState error={erro} onRetry={() => void concluir()} retrying={salvando} /> : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button onClick={onDepois} disabled={salvando}>
          Fazer isso depois
        </Button>
        <Button type="submit" variant="primary" loading={salvando} disabled={faltaCartao}>
          {salvando ? 'Ligando as contas…' : 'Concluir'}
        </Button>
      </div>
      {faltaCartao && (
        <p className="text-caption text-text-subtle sm:text-right">Para criar um cartão novo, preencha limite e os dias.</p>
      )}
    </form>
  )
}

function LinhaConta({
  conta,
  banco,
  destino,
  opcoes,
  autoFocus,
  cartao,
  precisaCartao,
  onDestino,
  onCartao,
}: {
  conta: ContaBanco
  banco: string
  destino: Destino
  opcoes: Account[]
  autoFocus: boolean
  cartao: DadosCartao
  precisaCartao: boolean
  onDestino: (d: Destino) => void
  onCartao: (d: DadosCartao) => void
}) {
  const ehCartao = conta.tipo === 'CREDIT'
  const Icone = ehCartao ? IconCard : IconWallet
  return (
    <li className="space-y-3 p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-fill text-text-muted">
          <Icone className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-semibold">{conta.nome}</span>
          <span className="block truncate text-caption text-text-muted">
            {ehCartao ? 'Cartão' : 'Conta'}
            {conta.numero ? ` · final ${conta.numero.replace(/\D/g, '').slice(-4)}` : ''}
            {conta.saldo !== null && conta.moeda ? ` · ${formatMoney(conta.saldo, conta.moeda)} no banco` : ''}
          </span>
        </span>
      </div>
      <Field label="Vai para">
        <select
          value={destino}
          autoFocus={autoFocus}
          onChange={(e) => onDestino(e.target.value as Destino)}
          className={`${inputClass} w-full`}
        >
          <option value="nova">Criar conta nova: “{nomeNovo(conta, banco)}”</option>
          {opcoes.map((a) => (
            <option key={a.id} value={`conta:${a.id}`}>
              {a.nome} · {a.moeda}
            </option>
          ))}
          <option value="pular">Não importar esta</option>
        </select>
      </Field>
      {destino === 'nova' && ehCartao && precisaCartao && (
        <div className="grid grid-cols-3 gap-3">
          <Field label="Limite">
            <TextInput
              required
              inputMode="decimal"
              value={cartao.limite}
              onChange={(e) => onCartao({ ...cartao, limite: e.target.value })}
              placeholder="5.000,00"
            />
          </Field>
          <Field label="Fecha dia">
            <TextInput
              required
              inputMode="numeric"
              value={cartao.fecha}
              onChange={(e) => onCartao({ ...cartao, fecha: e.target.value })}
              placeholder="3"
            />
          </Field>
          <Field label="Vence dia">
            <TextInput
              required
              inputMode="numeric"
              value={cartao.vence}
              onChange={(e) => onCartao({ ...cartao, vence: e.target.value })}
              placeholder="10"
            />
          </Field>
        </div>
      )}
    </li>
  )
}
