import { useMemo, useRef, useState } from 'react'
import type { DragEvent } from 'react'

import { useApiMutation, useCategoryTree, useOfxPreview } from '../api/hooks'
import type { CategoryTreeNode, ItemPrevia, Moeda, NovaContaImportacao, PreviaImportacao, ResultadoImportacao, Tipo } from '../api/types'
import { useScope } from '../app/scope'
import { IconAlert, IconBank, IconCheck, IconEye, IconEyeOff, IconFile, IconInfo, IconUpload } from '../components/icons'
import { Badge, Button, ButtonLink, Card, ErrorState, Field, inputClass, Money, PageHeader, Segmented, Skeleton } from '../components/ui'
import { estadoDaLinha } from '../lib/importacao'
import { formatDate, formatMoney } from '../lib/money'
import { href, replaceQuery, useRouteQuery } from '../lib/router'
import { NoAccounts, ScopeGate } from './common'
import { OpenFinancePanel } from './OpenFinancePanel'

type Aba = 'ofx' | 'banco'

export function ImportPage() {
  const q = useRouteQuery()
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
      <ScopeGate empty={<NoAccounts />}>{aba === 'ofx' ? <OfxImport /> : <OpenFinancePanel />}</ScopeGate>
    </>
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

  const enviar = (f: File, accountId = conta) => {
    setArquivo(f)
    setResultado(null)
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
            {resultado.jaExistiam > 0 && `${resultado.jaExistiam} já estavam no cofrinho e foram pulados. `}
            {resultado.assinaturasLigadas > 0 && `${resultado.assinaturasLigadas} cobranças foram ligadas às suas assinaturas.`}
          </p>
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
            <Field label="Importar para" hint={conta === 'auto' ? 'A moeda vem do arquivo. Se a conta não existir, é criada.' : undefined}>
              <select
                value={conta}
                onChange={(e) => {
                  const v = e.target.value === 'auto' ? 'auto' : Number(e.target.value)
                  setConta(v)
                  if (arquivo) enviar(arquivo, v)
                }}
                className={`${inputClass} w-full pr-8`}
              >
                <option value="auto">Pelo arquivo (moeda e banco)</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nome} · {a.tipo === 'CARTAO' ? 'cartão · ' : ''}
                    {a.moeda}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <DropZone arquivo={arquivo} onFile={(f) => enviar(f)} disabled={false} />
        </div>
        <details className="mt-4 text-caption text-text-muted">
          <summary className="summary-plain inline-flex min-h-11 items-center gap-1 font-semibold underline-offset-2 hover:underline pointer-fine:min-h-0">
            <IconInfo className="size-4" /> Como baixo o OFX do meu banco?
          </summary>
          <p className="mt-2 max-w-2xl">
            No site ou app do banco, procure <strong>Extrato</strong> → <strong>Exportar</strong> (ou "Salvar como") e escolha o
            formato <strong>OFX</strong> (às vezes aparece como "Money" ou "Quicken"). Para cartão, exporte a fatura em OFX. Pode
            importar o mesmo período mais de uma vez: o que já entrou é pulado.
          </p>
        </details>
      </Card>

      {previa.isPending && (
        <div role="status" className="space-y-3">
          <p className="text-body text-text-muted">Lendo o extrato…</p>
          <Skeleton className="h-48 w-full rounded-card" />
        </div>
      )}
      {previa.error ? (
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

/** A conta que vai ser criada, ou "usar uma conta existente" (só as da mesma moeda). */
function ContaNova({ nova, onUsarConta }: { nova: NovaContaImportacao; onUsarConta: (id: number) => void }) {
  const { accounts } = useScope()
  const mesmaMoeda = accounts.filter((a) => a.moeda === nova.moeda && a.tipo !== 'CARTAO')
  return (
    <div className="flex flex-col gap-3 rounded-control bg-info-soft px-3 py-3 sm:flex-row sm:items-end sm:justify-between">
      <p className="flex items-start gap-2 text-body text-info">
        <IconInfo className="mt-0.5 size-4 shrink-0" />
        <span>
          Conta nova em {NOME_MOEDA[nova.moeda]}: <strong>{nova.nome}</strong>, criada ao importar.
        </span>
      </p>
      {mesmaMoeda.length > 0 && (
        <div className="sm:w-64">
          <Field label="ou usar uma conta existente">
            <select
              value=""
              onChange={(e) => e.target.value && onUsarConta(Number(e.target.value))}
              className={`${inputClass} w-full pr-8`}
            >
              <option value="">Escolha…</option>
              {mesmaMoeda.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}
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
  PADRAO: 'sem pista: revise',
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

  const selecionados = previa.itens.filter((i) => escolhas[i.idExterno].importar)
  const importaveis = previa.itens.filter((i) => i.status !== 'JA_IMPORTADO')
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
        {previa.novaConta && <ContaNova nova={previa.novaConta} onUsarConta={onUsarConta} />}
        {previa.avisos.map((m) => (
          <p key={m} role="alert" className="flex items-start gap-2 rounded-control bg-warning-soft px-3 py-2 text-body text-warning">
            <IconAlert className="mt-0.5 size-4 shrink-0" />
            {m}
          </p>
        ))}

        <div className="flex flex-wrap gap-2 text-caption">
          <Badge tone="brand">{previa.resumo.novos} novos</Badge>
          {previa.resumo.parecidos > 0 && <Badge tone="warning">{previa.resumo.parecidos} parecem já lançados</Badge>}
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
            Saldo no banco em {formatDate(a.saldoEm)}: <strong>{fmt(a.saldoBanco!)}</strong>. No cofrinho, depois de importar os
            novos: <strong>{fmt(previa.saldoCofrinho!)}</strong>
            {Math.abs(diferenca) < 0.005
              ? '. Bateu!'
              : `. A diferença de ${fmt(Math.abs(diferenca))} costuma ser o saldo inicial da conta ou lançamentos de antes deste extrato.`}
            </span>
          </p>
        )}

        {previa.itens.length > 0 && (
          <>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-caption font-semibold text-text-muted pointer-fine:min-h-0">
              <input
                type="checkbox"
                checked={todos}
                onChange={(e) => importaveis.forEach((i) => set(i.idExterno, { importar: e.target.checked }))}
                className="size-4 accent-brand"
              />
              Selecionar todos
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
            disabled={selecionados.length === 0 || confirmar.isPending || selecionados.some((i) => !escolhas[i.idExterno].categoryId)}
            onClick={() =>
              confirmar.mutate(
                {
                  accountId: previa.accountId,
                  novaConta: previa.novaConta,
                  // conta existente escolhida: fica ligada à conta do banco do arquivo
                  chaveOfx: previa.accountId !== null ? (previa.arquivo?.chave ?? null) : null,
                  itens: selecionados.map((i) => ({
                    idExterno: i.idExterno,
                    data: i.data,
                    valor: i.valor,
                    tipo: i.tipo,
                    descricao: i.descricao,
                    categoryId: escolhas[i.idExterno].categoryId,
                    oculta: escolhas[i.idExterno].oculta,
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
      <input
        type="checkbox"
        checked={escolha.importar}
        disabled={ja}
        onChange={(e) => onChange({ importar: e.target.checked })}
        aria-label={`Importar ${i.descricao}`}
        className="size-5 shrink-0 accent-brand"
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
          {escolha.oculta && <Badge tone="info">entra oculto</Badge>}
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
              ? 'Oculto: conta no saldo, mas fica fora dos relatórios (ex.: pagamento de fatura)'
              : 'Ocultar dos relatórios'
          }
          aria-label={`Ocultar ${i.descricao} dos relatórios`}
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
  const grupos = useMemo(() => tree.filter((g) => g.tipo === tipo), [tree, tipo])
  return (
    <select
      value={value ?? ''}
      disabled={disabled}
      title={title}
      aria-label="Categoria"
      onChange={(e) => onChange(Number(e.target.value))}
      className={`${inputClass} min-w-0 flex-1 sm:w-48 sm:flex-none`}
    >
      <option value="" disabled>
        Categoria…
      </option>
      {grupos.map((g) =>
        g.subcategorias.length === 0 ? (
          <option key={g.id} value={g.id}>
            {g.nome}
          </option>
        ) : (
          <optgroup key={g.id} label={g.nome}>
            <option value={g.id}>{g.nome} (geral)</option>
            {g.subcategorias.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </optgroup>
        ),
      )}
    </select>
  )
}
