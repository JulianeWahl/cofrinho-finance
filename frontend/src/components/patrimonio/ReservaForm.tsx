import { useState } from 'react'
import type { ReactNode } from 'react'

import { useApiMutation } from '../../api/hooks'
import type { Investimento, PatrimonioResumo } from '../../api/types'
import { DialogForm, Field, Money, TextInput } from '../ui'

/** Escolhe quais contas e investimentos são a reserva de emergência e a meta em meses. */
export function ReservaForm({
  resumo,
  investimentos,
  onDone,
  onCancel,
}: {
  resumo: PatrimonioResumo
  investimentos: Investimento[]
  onDone: () => void
  onCancel: () => void
}) {
  const [meta, setMeta] = useState(String(resumo.reserva.metaMeses))
  const [contas, setContas] = useState(() => new Set(resumo.contas.filter((c) => c.reserva).map((c) => c.id)))
  const [invs, setInvs] = useState(() => new Set(investimentos.filter((i) => i.reserva).map((i) => i.id)))
  const salvar = useApiMutation<object, PatrimonioResumo>('PUT', () => '/patrimonio/reserva', {
    salvo: 'Reserva de emergência atualizada.',
  })
  const metaNum = /^\d{1,2}$/.test(meta) && +meta >= 1 && +meta <= 36 ? +meta : null

  const alternar = (set: Set<number>, id: number) => {
    const novo = new Set(set)
    if (novo.has(id)) novo.delete(id)
    else novo.add(id)
    return novo
  }

  return (
    <DialogForm
      submitLabel="Salvar"
      pending={salvar.isPending}
      error={salvar.error ?? (meta !== '' && metaNum === null ? new Error('A meta vai de 1 a 36 meses.') : null)}
      onCancel={onCancel}
      onSubmit={() => {
        if (metaNum === null) return
        salvar.mutate({ metaMeses: metaNum, contaIds: [...contas], investimentoIds: [...invs] }, { onSuccess: onDone })
      }}
    >
      <Field label="Meta em meses de gastos" hint="O comum é guardar de 3 a 12 meses do que você gasta.">
        <TextInput required inputMode="numeric" value={meta} onChange={(e) => setMeta(e.target.value)} className="w-24" />
      </Field>
      <Grupo titulo="Contas">
        {resumo.contas.length === 0 && <p className="text-body text-text-muted">Nenhuma conta.</p>}
        {resumo.contas.map((c) => (
          <Opcao
            key={`c${c.id}`}
            nome={c.nome}
            valor={<Money value={c.saldo} currency={c.moeda} />}
            marcado={contas.has(c.id)}
            onChange={() => setContas((s) => alternar(s, c.id))}
          />
        ))}
      </Grupo>
      <Grupo titulo="Investimentos">
        {investimentos.length === 0 && <p className="text-body text-text-muted">Nenhum investimento.</p>}
        {investimentos.map((i) => (
          <Opcao
            key={`i${i.id}`}
            nome={i.nome}
            valor={<Money value={i.valor} currency={i.moeda} />}
            marcado={invs.has(i.id)}
            onChange={() => setInvs((s) => alternar(s, i.id))}
          />
        ))}
      </Grupo>
    </DialogForm>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-caption font-semibold text-text-muted">{titulo}</legend>
      {children}
    </fieldset>
  )
}

function Opcao({ nome, valor, marcado, onChange }: { nome: string; valor: ReactNode; marcado: boolean; onChange: () => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-2 hover:bg-fill">
      <input type="checkbox" checked={marcado} onChange={onChange} className="size-4 accent-brand" />
      <span className="min-w-0 flex-1 truncate text-body">{nome}</span>
      <span className="text-body tabular-nums text-text-muted">{valor}</span>
    </label>
  )
}
