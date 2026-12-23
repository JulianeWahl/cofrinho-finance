import { useMemo, useRef, useState } from 'react'
import type { DragEvent } from 'react'

import { useApiMutation, useBancoAtivo, useCategoryTree, useOfxPreview } from '../api/hooks'
import type {
  AjusteSaldo,
  CategoryTreeNode,
  ItemPrevia,
  Moeda,
  NovaContaImportacao,
  PreviaImportacao,
  ResultadoImportacao,
  Subscription,
  Tipo,
} from '../api/types'
import { useScope } from '../app/scope'
import { IconAlert, IconBank, IconCheck, IconEye, IconEyeOff, IconFile, IconInfo, IconUpload } from '../components/icons'
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  ErrorState,
  Field,
  IntInput,
  MenuCampo,
  Money,
  MoneyInput,
  PageHeader,
  Segmented,
  Skeleton,
} from '../components/ui'
import { estadoDaLinha, rotuloDaParcela } from '../lib/importacao'
import { formatDate, formatMoney } from '../lib/money'
import { href, replaceQuery, useRouteQuery } from '../lib/router'
import { NoAccounts, ScopeGate } from './common'
import { EM_BREVE_BANCOS } from '../app/connect/ConnectAccount'
import { OpenFinancePanel } from './OpenFinancePanel'
import { erroArquivoOfx, lerValor } from '../lib/limites'

type Aba = 'ofx' | 'banco'

export function ImportPage() {
  const q = useRouteQuery()
  const bancoAtivo = useBancoAtivo()
  if (bancoAtivo === undefined) return <Skeleton className="h-64 w-full rounded-card" />
  // sem a Pluggy no servidor (site público) só existe o OFX, sem abas e sem o botão de banco
  if (!bancoAtivo) {
    return (
      <>
        <PageHeader
          as="h2"
          title="Importar extrato"
          subtitle="Baixe o extrato no app do banco e traga tudo de uma vez, sem digitar um por um."
        />
        {/* com zero contas também vale: a conta nasce do próprio arquivo */}
        <ScopeGate empty={<OfxImport />}>
          <OfxImport />
        </ScopeGate>
        <p className="text-caption text-text-muted">{EM_BREVE_BANCOS}</p>
      </>
    )
  }
  const aba: Aba = q.get('aba') === 'banco' ? 'banco' : 'ofx'
  return (
    <>
      <PageHeader as="h2" title="Importar e bancos" subtitle="Traga os lançamentos do banco sem digitar um por um." />
      <Segmented<Aba>
        label="Como importar"
        value={aba}
        onChange={(v) => replaceQuery({ secao: q.get('secao') ?? undefined, aba: v === 'ofx' ? undefined : v })}
        options={[
          {
            value: 'ofx',
            label: (
              <>
                <IconFile className="size-4" /> Arquivo OFX
              </>
            ),
          },
          {
            value: 'banco',
            label: (
              <>
                <IconBank className="size-4" /> Conectar banco
              </>
            ),
          },
        ]}
      />
      {aba === 'ofx' ? (
        <ScopeGate empty={<OfxImport />}>
          <OfxImport />
        </ScopeGate>
      ) : (
        <ScopeGate empty={<NoAccounts />}>
          <OpenFinancePanel />
        </ScopeGate>
      )}
    </>
  )
}

/** Passo a passo curto para baixar o OFX no app ou site do banco. */
export function ComoBaixarOfx() {
  return (
    <div className="mt-4 rounded-control bg-surface-sunken px-4 py-3">
      <p className="flex items-center gap-1.5 text-body font-semibold">
        <IconInfo className="size-4 text-text-muted" /> Como baixar o OFX no app do banco
      </p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-caption text-text-muted">
        <li>
          Abra o <strong>Extrato</strong> da conta. No cartão, abra a <strong>fatura</strong>.
        </li>
        <li>
          Escolha o período e toque em <strong>Exportar</strong>, <strong>Compartilhar</strong> ou <strong>Salvar</strong>.
        </li>
        <li>
          Escolha o formato <strong>OFX</strong>. Às vezes ele aparece como "Money" ou "Quicken".
        </li>
        <li>Traga o arquivo para cá. O que já entrou é pulado, então pode repetir o mesmo período.</li>
      </ol>
    </div>
  )
}

// ------------------------------------------------------------------- OFX

function OfxImport() {
  const { accounts, scope } = useScope()
  // padrão: a conta sai do próprio arquivo (moeda e banco); com uma conta escolhida no topo, ela
  const [conta, setConta] = useState<number | 'auto'>(scope.kind === 'account' ? scope.id : 'auto')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const previa = useOfxPreview()
  const [resultado, setResultado] = useState<ResultadoImportacao | null>(null)

  // extensão e tamanho conferidos aqui, antes de subir (o conteúdo o servidor confere)
  const [erroArquivo, setErroArquivo] = useState<string | null>(null)

  const enviar = (f: File, accountId = conta) => {
    setArquivo(f)
    setResultado(null)
    const erro = erroArquivoOfx(f)
    setErroArquivo(erro)
    if (erro) {
      previa.reset()
      return
    }
    previa.mutate({ accountId: accountId === 'auto' ? null : accountId, arquivo: f })
  }

  if (resultado) {
    return (
      <Card>
        <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-positive-soft text-positive" aria-hidden>
            <IconCheck className="size-7" />
          </span>
          <h2 className="text-title">
            {resultado.importadas === 0
              ? 'Nada novo para importar'
              : `${resultado.importadas} ${resultado.importadas === 1 ? 'lançamento importado' : 'lançamentos importados'}`}
          </h2>
          <p className="max-w-md text-body text-text-muted">
            {resultado.jaExistiam > 0 && `${resultado.jaExistiam} já estavam no Cofrinho e foram pulados. `}
            {resultado.transferencias > 0 &&
              `${resultado.transferencias} ${resultado.transferencias === 1 ? 'virou transferência' : 'viraram transferências'} entre suas contas. `}
            {resultado.parcelamentos > 0 &&
              `${resultado.parcelamentos} ${resultado.parcelamentos === 1 ? 'compra parcelada' : 'compras parceladas'} com as próximas parcelas já previstas. `}
            {resultado.assinaturasLigadas > 0 && `${resultado.assinaturasLigadas} cobranças foram ligadas às suas assinaturas.`}
          </p>
          <ConferirSaldo resultado={resultado} />
          <AssinaturasEncontradas assinaturas={resultado.assinaturas} />
          <div className="flex flex-wrap justify-center gap-2">
            <ButtonLink variant="primary" href={href('/panorama/extrato', { todo: 1 })}>
              Ver no extrato
            </ButtonLink>
            <Button
              onClick={() => {
                setResultado(null)
                setArquivo(null)
                previa.reset()
              }}
            >
              Importar outro arquivo
            </Button>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <>
      <Card title="1. Escolha a conta e o arquivo">
        <div className="flex flex-col gap-4 md:flex-row">
          <div className="md:w-72 md:shrink-0">
            <MenuCampo<'auto' | number>
              label="Importar para"
              hint={conta === 'auto' ? 'A moeda vem do arquivo. Se a conta não existir, é criada.' : undefined}
              value={conta}
              onChange={(v) => {
                setConta(v)
                if (arquivo) enviar(arquivo, v)
              }}
              options={[
                { value: 'auto', label: 'Pelo arquivo (moeda e banco)' },
                ...accounts.map((a) => ({ value: a.id, label: `${a.nome} · ${a.tipo === 'CARTAO' ? 'cartão · ' : ''}${a.moeda}` })),
              ]}
            />
          </div>
          <DropZone arquivo={arquivo} onFile={(f) => enviar(f)} disabled={false} />
        </div>
        <ComoBaixarOfx />
      </Card>

      {previa.isPending && (
        <div role="status" className="space-y-3">
          <p className="text-body text-text-muted">Lendo o extrato…</p>
          <Skeleton className="h-48 w-full rounded-card" />
        </div>
      )}
      {erroArquivo ? (
        <ErrorState error={new Error(erroArquivo)} />
      ) : previa.error ? (
        <ErrorState error={previa.error} onRetry={arquivo ? () => enviar(arquivo) : undefined} retrying={previa.isPending} />
      ) : null}
      {previa.data && (
        <PreviewCard
          key={`${previa.data.accountId ?? 'nova'}-${previa.data.itens.length}-${arquivo!.name}`}
          previa={previa.data}
          onDone={setResultado}
          onUsarConta={(id) => {
            setConta(id)
            if (arquivo) enviar(arquivo, id)
          }}
        />
      )}
    </>
  )
}

const NOME_MOEDA: Record<Moeda, string> = { BRL: 'reais', EUR: 'euros', USD: 'dólares' }

/** Limite, fechamento e vencimento do cartão que a fatura vai criar (os dias vêm sugeridos). */
interface DadosCartao {
  limite: string
  fecha: string
  vence: string
}

const dia = (s: string) => (/^\d{1,2}$/.test(s) && +s >= 1 && +s <= 31 ? +s : null)

/** A conta que vai ser criada, ou "usar uma conta existente" (só as da mesma moeda e do mesmo tipo). */
function ContaNova({
  nova,
  onUsarConta,
  cartao,
  onCartao,
}: {
  nova: NovaContaImportacao
  onUsarConta: (id: number) => void
  cartao: DadosCartao
  onCartao: (p: Partial<DadosCartao>) => void
}) {
  const { accounts } = useScope()
  const ehCartao = nova.tipo === 'CARTAO'
  const mesmas = accounts.filter((a) => a.moeda === nova.moeda && (a.tipo === 'CARTAO') === ehCartao)
  return (
    <div className="space-y-3 rounded-control bg-info-soft px-3 py-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="flex items-start gap-2 text-body text-info">
          <IconInfo className="mt-0.5 size-4 shrink-0" />
          <span>
            {ehCartao ? (
              <>
                Esta é a fatura de um cartão. Cartão novo <strong>{nova.nome}</strong>, criado ao importar. As compras vão para
                ele, nunca para a conta corrente.
              </>
            ) : (
              <>
                Conta nova em {NOME_MOEDA[nova.moeda]}: <strong>{nova.nome}</strong>, criada ao importar.
              </>
            )}
          </span>
        </p>
        {mesmas.length > 0 && (
          <div className="sm:w-64">
            <MenuCampo<number>
              label={ehCartao ? 'ou usar um cartão existente' : 'ou usar uma conta existente'}
              value=""
              onChange={onUsarConta}
              options={mesmas.map((a) => ({ value: a.id, label: a.nome }))}
            />
          </div>
        )}
      </div>
      {ehCartao && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Limite do cartão" hint="Está no app do banco.">
            <MoneyInput required placeholder="5.000,00" value={cartao.limite} onChange={(v) => onCartao({ limite: v })} />
          </Field>
          <Field label="Dia do fechamento" hint={nova.diaFechamento ? 'Sugerido pela fatura. Confira.' : undefined}>
            <IntInput required placeholder="3" max={31} value={cartao.fecha} onChange={(v) => onCartao({ fecha: v })} />
          </Field>
          <Field label="Dia do vencimento" hint={nova.diaVencimento ? 'Sugerido pela fatura. Confira.' : undefined}>
            <IntInput required placeholder="10" max={31} value={cartao.vence} onChange={(v) => onCartao({ vence: v })} />
          </Field>
        </div>
      )}
    </div>
  )
}

/** Depois de importar, o saldo do banco no arquivo e o do Cofrinho lado a lado, com "Ajustar saldo". */
function ConferirSaldo({ resultado: r }: { resultado: ResultadoImportacao }) {
  const ajustar = useApiMutation<object, AjusteSaldo>('POST', () => '/imports/ajustar-saldo')
  if (r.saldoBanco == null || r.saldoCofrinho == null || !r.saldoEm || r.accountId == null) return null
  const moeda = r.moeda ?? 'BRL'
  const bate = Math.abs(r.saldoBanco - r.saldoCofrinho) < 0.005
  if (ajustar.data) {
    return (
      <p className="flex items-center gap-2 rounded-control bg-positive-soft px-3 py-2 text-body text-positive">
        <IconCheck className="size-4 shrink-0" /> Saldo ajustado. {r.accountNome} agora mostra{' '}
        <Money value={ajustar.data.saldo} currency={moeda} /> em {formatDate(r.saldoEm)}, como o banco.
      </p>
    )
  }
  return (
    <div
      className={`flex max-w-lg flex-col items-center gap-2 rounded-control px-3 py-3 text-body ${bate ? 'bg-positive-soft text-positive' : 'bg-info-soft text-info'}`}
    >
      <p>
        Em {formatDate(r.saldoEm)}, o banco diz <strong>{formatMoney(r.saldoBanco, moeda)}</strong>, o Cofrinho calcula{' '}
        <strong>{formatMoney(r.saldoCofrinho, moeda)}</strong>.{bate ? ' Os saldos batem.' : ''}
      </p>
      {!bate && (
        <>
          <p className="text-caption">
            A diferença costuma ser o saldo de antes do primeiro extrato. O ajuste entra fora dos gastos e das receitas.
          </p>
          {ajustar.error ? <ErrorState error={ajustar.error} /> : null}
          <Button
            variant="primary"
            disabled={ajustar.isPending}
            onClick={() => ajustar.mutate({ accountId: r.accountId, saldoBanco: r.saldoBanco, data: r.saldoEm })}
          >
            {ajustar.isPending ? 'Ajustando…' : 'Ajustar saldo'}
          </Button>
        </>
      )}
    </div>
  )
}

/** "Encontrei N possíveis assinaturas": confirmar ou dizer que não é. */
function AssinaturasEncontradas({ assinaturas }: { assinaturas: Subscription[] }) {
  const [decididas, setDecididas] = useState<Record<number, 'sim' | 'nao'>>({})
  const ignorar = useApiMutation<{ id: number; ignorada: boolean }, Subscription>('PATCH', (v) => `/subscriptions/${v.id}/ignorada`)
  if (assinaturas.length === 0) return null
  const n = assinaturas.length
  return (
    <div className="w-full max-w-lg rounded-control border border-border px-4 py-3 text-left">
      <p className="text-body font-semibold">
        Encontrei {n} {n === 1 ? 'possível assinatura' : 'possíveis assinaturas'}
      </p>
      <p className="text-caption text-text-muted">Cobranças do mesmo valor, todo mês. Confirme o que é assinatura.</p>
      <ul className="mt-2 divide-y divide-border">
        {assinaturas.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-2 py-2">
            <span className="min-w-0 flex-1 truncate text-body">{s.descricao}</span>
            <Money value={s.valor} currency={s.moeda} />
            {decididas[s.id] ? (
              <Badge tone={decididas[s.id] === 'sim' ? 'positive' : 'neutral'}>
                {decididas[s.id] === 'sim' ? 'Assinatura' : 'Não é assinatura'}
              </Badge>
            ) : (
              <span className="flex gap-1">
                <Button size="sm" onClick={() => setDecididas((d) => ({ ...d, [s.id]: 'sim' }))}>
                  É assinatura
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={ignorar.isPending}
                  onClick={() =>
                    ignorar.mutate(
                      { id: s.id, ignorada: true },
                      { onSuccess: () => setDecididas((d) => ({ ...d, [s.id]: 'nao' })) },
                    )
                  }
                >
                  Não é
                </Button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function DropZone({ arquivo, onFile, disabled }: { arquivo: File | null; onFile: (f: File) => void; disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const drop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    const f = e.dataTransfer.files[0]
    if (f && !disabled) onFile(f)
  }
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      role="group"
      aria-label="Arquivo do extrato"
      className={`flex min-h-28 flex-1 flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed p-4 text-center transition-colors duration-fast ${
        over ? 'border-brand bg-brand-soft' : 'border-border-strong bg-surface-sunken'
      }`}
    >
      <p className="flex items-center gap-1.5 text-body" aria-live="polite">
        {over ? (
          'Solte para ler o arquivo'
        ) : arquivo ? (
          <>
            <IconFile className="size-4 text-text-muted" /> <strong>{arquivo.name}</strong>
          </>
        ) : disabled ? (
          'Escolha primeiro a conta ao lado'
        ) : (
          'Arraste o arquivo .ofx aqui ou'
        )}
      </p>
      <Button icon={IconUpload} onClick={() => input.current?.click()} disabled={disabled}>
        {arquivo ? 'Trocar arquivo' : 'Escolher arquivo'}
      </Button>
      <input
        ref={input}
        type="file"
        accept=".ofx,.OFX,application/x-ofx"
        className="sr-only"
        aria-label="Arquivo OFX"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFile(f)
          e.target.value = ''
        }}
      />
    </div>
  )
}

interface Escolha {
  importar: boolean
  categoryId: number | null
  oculta: boolean
}

const MOTIVO: Record<ItemPrevia['motivo'], string> = {
  HISTORICO: 'como você já classificou antes',
  PALAVRA_CHAVE: 'pelo nome do estabelecimento',
  PADRAO: 'sem pista, vale revisar',
}

function PreviewCard({
  previa,
  onDone,
  onUsarConta,
}: {
  previa: PreviaImportacao
  onDone: (r: ResultadoImportacao) => void
  onUsarConta: (id: number) => void
}) {
  const tree = useCategoryTree()
  const confirmar = useApiMutation<object, ResultadoImportacao>('POST', () => '/imports/ofx/confirm')
  const [escolhas, setEscolhas] = useState<Record<string, Escolha>>(() =>
    Object.fromEntries(
      previa.itens.map((i) => [i.idExterno, { importar: i.status === 'NOVO', categoryId: i.categoryId, oculta: i.oculta }]),
    ),
  )
  const set = (id: string, patch: Partial<Escolha>) => setEscolhas((e) => ({ ...e, [id]: { ...e[id], ...patch } }))
  const fmt = (v: number) => formatMoney(v, previa.moeda)
  const nova = previa.novaConta
  const [cartao, setCartao] = useState<DadosCartao>(() => ({
    limite: '',
    fecha: nova?.diaFechamento ? String(nova.diaFechamento) : '',
    vence: nova?.diaVencimento ? String(nova.diaVencimento) : '',
  }))
  const limite = lerValor(cartao.limite)?.n ?? null
  const faltaCartao = nova?.tipo === 'CARTAO' && (limite === null || dia(cartao.fecha) === null || dia(cartao.vence) === null)

  const selecionados = previa.itens.filter((i) => escolhas[i.idExterno].importar)
  // "selecionar todos" pega só os novos. Possível duplicado a pessoa marca um por um.
  const importaveis = previa.itens.filter((i) => i.status === 'NOVO')
  const todos = importaveis.length > 0 && importaveis.every((i) => escolhas[i.idExterno].importar)
  const a = previa.arquivo
  const diferenca = a?.saldoBanco != null && previa.saldoCofrinho != null ? previa.saldoCofrinho - a.saldoBanco : null

  return (
    <Card
      title="2. Confira antes de importar"
      subtitle={
        a?.inicio && a?.fim
          ? `${previa.accountNome} · extrato de ${formatDate(a.inicio)} a ${formatDate(a.fim)}`
          : previa.accountNome
      }
    >
      <div className="space-y-4">
        {nova && (
          <ContaNova
            nova={nova}
            onUsarConta={onUsarConta}
            cartao={cartao}
            onCartao={(p) => setCartao((c) => ({ ...c, ...p }))}
          />
        )}
        {previa.avisos.map((m) => (
          <p key={m} role="alert" className="flex items-start gap-2 rounded-control bg-warning-soft px-3 py-2 text-body text-warning">
            <IconAlert className="mt-0.5 size-4 shrink-0" />
            {m}
          </p>
        ))}

        <div className="flex flex-wrap gap-2 text-caption">
          <Badge tone="brand">{previa.resumo.novos} novos</Badge>
          {previa.resumo.parecidos > 0 && <Badge tone="warning">{previa.resumo.parecidos} {previa.resumo.parecidos === 1 ? 'possível duplicado' : 'possíveis duplicados'}</Badge>}
          {previa.resumo.jaImportados > 0 && <Badge>{previa.resumo.jaImportados} já importados</Badge>}
          <Badge tone="positive">
            entradas <Money value={previa.resumo.entradas} currency={previa.moeda} sign="always" />
          </Badge>
          <Badge tone="negative">
            saídas <Money value={-previa.resumo.saidas} currency={previa.moeda} sign="always" />
          </Badge>
        </div>

        {diferenca !== null && a?.saldoEm && (
          <p
            className={`flex items-start gap-2 rounded-control px-3 py-2 text-body ${Math.abs(diferenca) < 0.005 ? 'bg-positive-soft text-positive' : 'bg-info-soft text-info'}`}
          >
            {Math.abs(diferenca) < 0.005 ? <IconCheck className="mt-0.5 size-4 shrink-0" /> : <IconInfo className="mt-0.5 size-4 shrink-0" />}
            <span>
            O banco mostra <strong>{fmt(a.saldoBanco!)}</strong> em {formatDate(a.saldoEm)}. Depois de importar os novos, o
            cofrinho fica com <strong>{fmt(previa.saldoCofrinho!)}</strong>
            {Math.abs(diferenca) < 0.005
              ? '. Bateu!'
              : `. A diferença de ${fmt(Math.abs(diferenca))} costuma ser o saldo de antes deste extrato. Depois de importar, dá para ajustar.`}
            </span>
          </p>
        )}

        {previa.itens.length > 0 && (
          <>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-caption font-semibold text-text-muted pointer-fine:min-h-0">
              <Checkbox checked={todos} onChange={(e) => importaveis.forEach((i) => set(i.idExterno, { importar: e.target.checked }))} />
              Selecionar todos os novos
            </label>
            <ul className="-mx-5 divide-y divide-border border-y border-border sm:-mx-6">
              {previa.itens.map((i) => (
                <PreviewRow
                  key={i.idExterno}
                  item={i}
                  escolha={escolhas[i.idExterno]}
                  tree={tree.data ?? []}
                  moeda={previa.moeda}
                  onChange={(p) => set(i.idExterno, p)}
                />
              ))}
            </ul>
          </>
        )}

        {confirmar.error ? <ErrorState error={confirmar.error} /> : null}
        <div className="sticky bottom-20 z-10 -mx-5 flex flex-wrap items-center justify-end gap-3 border-t border-border bg-surface px-5 py-3 sm:-mx-6 sm:px-6 lg:bottom-0">
          <span className="text-body text-text-muted">
            {selecionados.length} de {previa.itens.length} selecionados
          </span>
          <Button
            variant="primary"
            disabled={
              selecionados.length === 0 ||
              confirmar.isPending ||
              faltaCartao ||
              selecionados.some((i) => !escolhas[i.idExterno].categoryId)
            }
            onClick={() =>
              confirmar.mutate(
                {
                  accountId: previa.accountId,
                  novaConta:
                    nova && nova.tipo === 'CARTAO'
                      ? { ...nova, limite, diaFechamento: dia(cartao.fecha), diaVencimento: dia(cartao.vence) }
                      : nova,
                  saldoBanco: previa.arquivo?.saldoBanco ?? null,
                  saldoEm: previa.arquivo?.saldoEm ?? null,
                  // conta existente escolhida: fica ligada à conta do banco do arquivo
                  chaveOfx: previa.accountId !== null ? (previa.arquivo?.chave ?? null) : null,
                  itens: selecionados.map((i) => ({
                    idExterno: i.idExterno,
                    data: i.data,
                    valor: i.valor,
                    tipo: i.tipo,
                    descricao: i.descricao,
                    descricaoOriginal: i.descricaoOriginal,
                    categoryId: escolhas[i.idExterno].categoryId,
                    oculta: escolhas[i.idExterno].oculta,
                    // transferência ligada ao outro lado só se continuar fora dos gastos
                    outroLadoId: i.outroLado && escolhas[i.idExterno].oculta ? i.outroLado.id : null,
                    parcela: i.parcela
                      ? { numero: i.parcela.numero, total: i.parcela.total, base: i.parcela.base, dataCompra: i.parcela.dataCompra }
                      : null,
                  })),
                },
                { onSuccess: onDone },
              )
            }
          >
            {confirmar.isPending
              ? 'Importando…'
              : `Importar ${selecionados.length} ${selecionados.length === 1 ? 'lançamento' : 'lançamentos'}`}
          </Button>
        </div>
      </div>
    </Card>
  )
}

function PreviewRow({
  item: i,
  escolha,
  tree,
  moeda,
  onChange,
}: {
  item: ItemPrevia
  escolha: Escolha
  tree: CategoryTreeNode[]
  moeda: string
  onChange: (p: Partial<Escolha>) => void
}) {
  const ja = i.status === 'JA_IMPORTADO'
  const receita = i.tipo === 'RECEITA'
  const estado = estadoDaLinha(i)
  return (
    <li className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 sm:px-6 ${ja ? 'opacity-60' : ''}`}>
      <Checkbox
        checked={escolha.importar}
        disabled={ja}
        onChange={(e) => onChange({ importar: e.target.checked })}
        aria-label={`Importar ${i.descricao}`}
      />
      <div className="min-w-0 flex-1 basis-48">
        <p className="truncate text-body font-semibold" title={i.descricao}>
          {i.descricao}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-text-muted">
          <span>{formatDate(i.data)}</span>
          <Badge tone={estado.tom} icon={estado.tom === 'warning' ? IconAlert : undefined}>
            {estado.rotulo}
          </Badge>
          {estado.dica && <span>{estado.dica}</span>}
          {i.transferencia && escolha.oculta ? (
            <Badge tone="info">
              Transferência · {i.transferencia}
              {i.outroLado ? ` com ${i.outroLado.accountNome}` : ''}
            </Badge>
          ) : (
            escolha.oculta && <Badge tone="info">entra oculto</Badge>
          )}
          {i.parcela && <Badge tone="neutral">{rotuloDaParcela(i.parcela)}</Badge>}
        </div>
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <CategoryInline
          tree={tree}
          tipo={i.tipo}
          value={escolha.categoryId}
          disabled={ja}
          title={escolha.categoryId === i.categoryId ? `Sugerida ${MOTIVO[i.motivo]}` : undefined}
          onChange={(id) => onChange({ categoryId: id })}
        />
        <button
          type="button"
          disabled={ja}
          onClick={() => onChange({ oculta: !escolha.oculta })}
          aria-pressed={escolha.oculta}
          title={
            escolha.oculta
              ? 'Transferência ou oculto. Conta no saldo, mas fica fora dos gastos.'
              : 'Marcar como transferência entre suas contas (fica fora dos gastos)'
          }
          aria-label={`Marcar ${i.descricao} como transferência`}
          className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-fast disabled:opacity-40 pointer-fine:size-9 ${
            escolha.oculta ? 'bg-info-soft text-info' : 'text-text-muted hover:bg-fill hover:text-text'
          }`}
        >
          {escolha.oculta ? <IconEyeOff className="size-4" /> : <IconEye className="size-4" />}
        </button>
        <span className="ml-auto w-28 text-right text-body font-semibold">
          <Money value={receita ? i.valor : -i.valor} currency={moeda} sign="always" tone />
        </span>
      </div>
    </li>
  )
}

function CategoryInline({
  tree,
  tipo,
  value,
  onChange,
  disabled,
  title,
}: {
  tree: CategoryTreeNode[]
  tipo: Tipo
  value: number | null
  onChange: (id: number) => void
  disabled?: boolean
  title?: string
}) {
  const opcoes = useMemo(
    () =>
      tree
        .filter((g) => g.tipo === tipo)
        .flatMap((g) => [
          { value: g.id, label: g.subcategorias.length ? `${g.nome} (geral)` : g.nome },
          ...g.subcategorias.map((sub) => ({ value: sub.id, label: sub.nome, recuo: true })),
        ]),
    [tree, tipo],
  )
  return (
    <MenuCampo<number>
      label="Categoria"
      rotuloOculto
      placeholder="Categoria…"
      value={value ?? ''}
      onChange={onChange}
      disabled={disabled}
      title={title}
      options={opcoes}
      className="min-w-0 flex-1 sm:w-48 sm:flex-none"
    />
  )
}
