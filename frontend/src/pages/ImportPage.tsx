import { useMemo, useRef, useState } from 'react'
import type { DragEvent } from 'react'

import { useApiMutation, useCategoryTree, useOfxPreview } from '../api/hooks'
import type { CategoryTreeNode, ItemPrevia, PreviaImportacao, ResultadoImportacao, Tipo } from '../api/types'
import { useScope } from '../app/scope'
import { AccountSelect } from '../components/forms'
import { Badge, Button, buttonStyles, Card, ErrorMessage, inputClass, PageHeader, Segmented, Spinner } from '../components/ui'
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
          { value: 'ofx', label: '📄 Arquivo OFX' },
          { value: 'banco', label: '🏦 Conectar banco' },
        ]}
      />
      <ScopeGate empty={<NoAccounts />}>{aba === 'ofx' ? <OfxImport /> : <OpenFinancePanel />}</ScopeGate>
    </>
  )
}

// ------------------------------------------------------------------- OFX

function OfxImport() {
  const { accounts, scope, moeda } = useScope()
  const inicial = scope.kind === 'account' ? scope.id : accounts.find((a) => a.moeda === moeda)?.id
  const [conta, setConta] = useState<number | ''>(inicial ?? '')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const previa = useOfxPreview()
  const [resultado, setResultado] = useState<ResultadoImportacao | null>(null)

  const enviar = (f: File, accountId = conta) => {
    setArquivo(f)
    setResultado(null)
    if (accountId !== '') previa.mutate({ accountId, arquivo: f })
  }

  if (resultado) {
    return (
      <Card>
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="text-4xl" aria-hidden>
            🐷
          </span>
          <h2 className="text-lg font-bold">
            {resultado.importadas === 0
              ? 'Nada novo para importar'
              : `${resultado.importadas} ${resultado.importadas === 1 ? 'lançamento importado' : 'lançamentos importados'}`}
          </h2>
          <p className="max-w-md text-sm text-muted">
            {resultado.jaExistiam > 0 && `${resultado.jaExistiam} já estavam no cofrinho e foram pulados. `}
            {resultado.assinaturasLigadas > 0 && `${resultado.assinaturasLigadas} cobranças foram ligadas às suas assinaturas.`}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <a className={buttonStyles('primary')} href={href('/panorama/extrato', { todo: 1 })}>
              Ver no extrato
            </a>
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
        <div className="grid gap-4 md:grid-cols-[minmax(0,18rem)_1fr]">
          <AccountSelect
            accounts={accounts}
            value={conta}
            label="Importar para"
            onChange={(id) => {
              setConta(id)
              if (arquivo) enviar(arquivo, id)
            }}
          />
          <DropZone arquivo={arquivo} onFile={(f) => enviar(f)} disabled={conta === ''} />
        </div>
        <details className="mt-4 text-xs text-muted">
          <summary className="cursor-pointer font-semibold">Como baixo o OFX do meu banco?</summary>
          <p className="mt-2 max-w-2xl">
            No site ou app do banco, procure <strong>Extrato</strong> → <strong>Exportar</strong> (ou "Salvar como") e escolha o
            formato <strong>OFX</strong> (às vezes aparece como "Money" ou "Quicken"). Para cartão, exporte a fatura em OFX. Pode
            importar o mesmo período mais de uma vez: o que já entrou é pulado.
          </p>
        </details>
      </Card>

      {previa.isPending && <Spinner label="Lendo o extrato…" />}
      {previa.error ? <ErrorMessage error={previa.error} /> : null}
      {previa.data && <PreviewCard key={previa.data.itens.length + arquivo!.name} previa={previa.data} onDone={setResultado} />}
    </>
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
      className={`flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-4 text-center transition-colors ${
        over ? 'border-brand bg-brand-soft' : 'border-line bg-surface-2/40'
      }`}
    >
      <p className="text-sm">
        {arquivo ? (
          <>
            📄 <strong>{arquivo.name}</strong>
          </>
        ) : (
          'Arraste o arquivo .ofx aqui'
        )}
      </p>
      <Button onClick={() => input.current?.click()} disabled={disabled}>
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

function PreviewCard({ previa, onDone }: { previa: PreviaImportacao; onDone: (r: ResultadoImportacao) => void }) {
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
        {previa.avisos.map((m) => (
          <p key={m} role="alert" className="rounded-xl bg-warning-soft px-3 py-2 text-sm text-warning">
            ⚠ {m}
          </p>
        ))}

        <div className="flex flex-wrap gap-2 text-xs">
          <Badge tone="brand">{previa.resumo.novos} novos</Badge>
          {previa.resumo.parecidos > 0 && <Badge tone="warning">{previa.resumo.parecidos} parecem já lançados</Badge>}
          {previa.resumo.jaImportados > 0 && <Badge>{previa.resumo.jaImportados} já importados</Badge>}
          <Badge tone="positive">+ {fmt(previa.resumo.entradas)}</Badge>
          <Badge tone="negative">− {fmt(previa.resumo.saidas)}</Badge>
        </div>

        {diferenca !== null && a?.saldoEm && (
          <p
            className={`rounded-xl px-3 py-2 text-sm ${Math.abs(diferenca) < 0.005 ? 'bg-positive-soft text-positive' : 'bg-info-soft text-info'}`}
          >
            {Math.abs(diferenca) < 0.005 ? '✓ ' : 'ℹ '}
            Saldo no banco em {formatDate(a.saldoEm)}: <strong>{fmt(a.saldoBanco!)}</strong>. No cofrinho, depois de importar os
            novos: <strong>{fmt(previa.saldoCofrinho!)}</strong>
            {Math.abs(diferenca) < 0.005
              ? ' — bateu!'
              : `. A diferença de ${fmt(Math.abs(diferenca))} costuma ser o saldo inicial da conta ou lançamentos de antes deste extrato.`}
          </p>
        )}

        {previa.itens.length > 0 && (
          <>
            <label className="flex items-center gap-2 text-xs font-semibold text-muted">
              <input
                type="checkbox"
                checked={todos}
                onChange={(e) => importaveis.forEach((i) => set(i.idExterno, { importar: e.target.checked }))}
                className="size-4 accent-brand"
              />
              Selecionar todos
            </label>
            <ul className="-mx-5 divide-y divide-line border-y border-line sm:-mx-6">
              {previa.itens.map((i) => (
                <PreviewRow
                  key={i.idExterno}
                  item={i}
                  escolha={escolhas[i.idExterno]}
                  tree={tree.data ?? []}
                  fmt={fmt}
                  onChange={(p) => set(i.idExterno, p)}
                />
              ))}
            </ul>
          </>
        )}

        {confirmar.error ? <ErrorMessage error={confirmar.error} /> : null}
        <div className="sticky bottom-20 z-10 -mx-5 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-surface px-5 py-3 sm:-mx-6 sm:px-6 lg:bottom-0">
          <span className="text-sm text-muted">
            {selecionados.length} de {previa.itens.length} selecionados
          </span>
          <Button
            variant="primary"
            disabled={selecionados.length === 0 || confirmar.isPending || selecionados.some((i) => !escolhas[i.idExterno].categoryId)}
            onClick={() =>
              confirmar.mutate(
                {
                  accountId: previa.accountId,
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
  fmt,
  onChange,
}: {
  item: ItemPrevia
  escolha: Escolha
  tree: CategoryTreeNode[]
  fmt: (v: number) => string
  onChange: (p: Partial<Escolha>) => void
}) {
  const ja = i.status === 'JA_IMPORTADO'
  const receita = i.tipo === 'RECEITA'
  return (
    <li className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 sm:px-6 ${ja ? 'opacity-55' : ''}`}>
      <input
        type="checkbox"
        checked={escolha.importar}
        disabled={ja}
        onChange={(e) => onChange({ importar: e.target.checked })}
        aria-label={`Importar ${i.descricao}`}
        className="size-4 shrink-0 accent-brand"
      />
      <div className="min-w-0 flex-1 basis-48">
        <p className="truncate text-sm font-semibold" title={i.descricao}>
          {i.descricao}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span>{formatDate(i.data)}</span>
          {ja && <Badge>Já importado</Badge>}
          {i.status === 'PARECIDO' && i.parecido && (
            <Badge tone="warning">
              Parece "{i.parecido.descricao ?? 'sem descrição'}" de {formatDate(i.parecido.data)}
              {i.parecido.origem === 'TELEGRAM' ? ' (bot)' : ''}
            </Badge>
          )}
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
          className={`rounded-lg px-2 py-1 text-base ${escolha.oculta ? 'bg-info-soft' : 'hover:bg-surface-2'}`}
        >
          <span aria-hidden>{escolha.oculta ? '🙈' : '👁️'}</span>
          <span className="sr-only">Ocultar</span>
        </button>
        <span className={`ml-auto w-28 text-right text-sm font-bold tabular-nums ${receita ? 'text-positive' : ''}`}>
          {receita ? '+ ' : '− '}
          {fmt(i.valor)}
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
  const nome = (icone: string | null, n: string) => (icone ? `${icone} ${n}` : n)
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
            {nome(g.icone, g.nome)}
          </option>
        ) : (
          <optgroup key={g.id} label={nome(g.icone, g.nome)}>
            <option value={g.id}>{nome(g.icone, g.nome)} (geral)</option>
            {g.subcategorias.map((s) => (
              <option key={s.id} value={s.id}>
                {nome(s.icone, s.nome)}
              </option>
            ))}
          </optgroup>
        ),
      )}
    </select>
  )
}
