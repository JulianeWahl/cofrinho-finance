import { useState } from 'react'

import { useApiMutation } from '../../api/hooks'
import type { Pote, PoteMovimentado } from '../../api/types'
import { formatMoney, parseMoney } from '../../lib/money'
import { todayIso } from '../../lib/month'
import { DialogForm, Field, Segmented, TextInput } from '../ui'

type Acao = 'guardar' | 'retirar'

/** Guardar ou retirar dinheiro de um pote (só marca no cofrinho; o saldo das contas não muda). */
export function MovimentoForm({ pote, acao: inicial, onDone, onCancel }: { pote: Pote; acao: Acao; onDone: () => void; onCancel: () => void }) {
  const [acao, setAcao] = useState<Acao>(inicial)
  const [valor, setValor] = useState('')
  const [descricao, setDescricao] = useState('')
  const [data, setData] = useState(todayIso())
  const mover = useApiMutation<object, PoteMovimentado>('POST', () => `/potes/${pote.id}/movimentos`, {
    salvo: (r) =>
      r.chegouNaMeta
        ? `Meta batida! ${r.pote.nome} chegou em ${formatMoney(r.pote.meta ?? r.pote.guardado, r.pote.moeda)}.`
        : `${r.movimento.valor > 0 ? 'Guardado' : 'Retirado'} ${formatMoney(Math.abs(r.movimento.valor), r.pote.moeda)} ${r.movimento.valor > 0 ? 'em' : 'de'} ${r.pote.nome}.`,
  })
  const num = parseMoney(valor)
  const problema = valor.trim() !== '' && (num === null || num <= 0) ? 'Confira o valor.' : null

  return (
    <DialogForm
      submitLabel={acao === 'guardar' ? 'Guardar' : 'Retirar'}
      pending={mover.isPending}
      error={mover.error ?? (problema ? new Error(problema) : null)}
      onCancel={onCancel}
      onSubmit={() => {
        if (problema || num === null) return
        mover.mutate(
          { valor: acao === 'guardar' ? num : -num, descricao: descricao.trim() || null, data },
          { onSuccess: onDone },
        )
      }}
    >
      <Segmented<Acao>
        label="O que fazer"
        value={acao}
        onChange={setAcao}
        options={[
          { value: 'guardar', label: 'Guardar' },
          { value: 'retirar', label: 'Retirar' },
        ]}
      />
      <p className="text-caption text-text-muted">
        No pote agora: {formatMoney(pote.guardado, pote.moeda)}. O dinheiro continua na conta: o pote só separa quanto é
        para este objetivo.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={`Valor (${pote.moeda})`}>
          <TextInput required autoFocus inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="200,00" />
        </Field>
        <Field label="Data">
          <TextInput required type="date" max={todayIso()} value={data} onChange={(e) => setData(e.target.value)} />
        </Field>
      </div>
      <Field label="Descrição (opcional)">
        <TextInput maxLength={120} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="13º salário" />
      </Field>
    </DialogForm>
  )
}
