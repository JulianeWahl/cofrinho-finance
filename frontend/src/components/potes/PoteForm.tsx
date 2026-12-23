import { useState } from 'react'

import { useApiMutation } from '../../api/hooks'
import type { Moeda, Pote } from '../../api/types'
import { parseMoney } from '../../lib/money'
import { currentMonth } from '../../lib/month'
import { corDoTile, type CorTile } from '../categoryIcons'
import { IconPicker, TileColorPicker } from '../forms'
import { DialogForm, Field, Segmented, TextInput } from '../ui'

/** Criar ou editar um pote. No pote Reserva só mudam nome, ícone, cor e prazo. */
export function PoteForm({ pote, reserva = false, onDone, onCancel }: { pote?: Pote; reserva?: boolean; onDone: () => void; onCancel: () => void }) {
  const editar = pote !== undefined
  const ehReserva = pote ? pote.tipo === 'RESERVA' : reserva
  const [nome, setNome] = useState(pote?.nome ?? (ehReserva ? 'Reserva de emergência' : ''))
  const [icone, setIcone] = useState<string>(pote?.icone ?? (ehReserva ? 'dinheiro' : 'presente'))
  const [cor, setCor] = useState<CorTile | null>((pote?.cor as CorTile | null) ?? (ehReserva ? 'verde' : null))
  const [moeda, setMoeda] = useState<Moeda>(pote?.moeda ?? 'BRL')
  const [meta, setMeta] = useState(pote?.meta != null && !ehReserva ? String(pote.meta).replace('.', ',') : '')
  const [prazo, setPrazo] = useState(pote?.prazo ?? '')
  const salvar = useApiMutation<object, Pote>(editar ? 'PUT' : 'POST', () => (editar ? `/potes/${pote.id}` : '/potes'), {
    salvo: (r) => (editar ? `Pote ${r.nome} atualizado.` : `Pote ${r.nome} criado.`),
  })
  const metaNum = parseMoney(meta)
  const problema = !ehReserva && meta.trim() !== '' && (metaNum === null || metaNum <= 0) ? 'Confira a meta.' : null
  const corVista = corDoTile(icone, cor)

  return (
    <DialogForm
      submitLabel={editar ? 'Salvar' : 'Criar pote'}
      pending={salvar.isPending}
      error={salvar.error ?? (problema ? new Error(problema) : null)}
      onCancel={onCancel}
      onSubmit={() => {
        if (problema) return
        salvar.mutate(
          {
            nome: nome.trim(),
            icone,
            cor,
            moeda: ehReserva ? 'BRL' : moeda,
            meta: ehReserva ? null : metaNum,
            prazo: prazo || null,
            tipo: ehReserva ? 'RESERVA' : 'COMUM',
          },
          { onSuccess: onDone },
        )
      }}
    >
      {ehReserva && (
        <p className="rounded-control bg-surface-sunken px-3 py-2.5 text-body text-text-muted">
          Este pote acompanha a reserva de emergência do Patrimônio. O valor guardado e a meta (meses da meta vezes o
          gasto médio por mês) vêm de lá.
        </p>
      )}
      <Field label="Nome">
        <TextInput required autoFocus maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Viagem a Lisboa" />
      </Field>
      {!ehReserva && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <span className="text-caption font-semibold text-text-muted">Moeda</span>
            <Segmented<Moeda>
              label="Moeda"
              value={moeda}
              onChange={setMoeda}
              options={[
                { value: 'BRL', label: 'Real (BRL)' },
                { value: 'EUR', label: 'Euro (EUR)' },
                { value: 'USD', label: 'Dólar (USD)' },
              ]}
            />
          </div>
          <Field label="Meta">
            <TextInput required inputMode="decimal" value={meta} onChange={(e) => setMeta(e.target.value)} placeholder="3.000,00" />
          </Field>
        </div>
      )}
      <Field label="Prazo (opcional)" hint="Com prazo, o cofrinho calcula quanto guardar por mês.">
        <TextInput type="month" min={currentMonth()} value={prazo} onChange={(e) => setPrazo(e.target.value)} className="sm:w-56" />
      </Field>
      {/* sem <label> em volta: clicar no título escolheria o primeiro botão da grade */}
      <div className="flex flex-col gap-1.5">
        <span className="text-caption font-semibold text-text-muted" aria-hidden>
          Ícone
        </span>
        <IconPicker value={icone} cor={corVista} onChange={setIcone} />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-caption font-semibold text-text-muted" aria-hidden>
          Cor
        </span>
        <TileColorPicker icone={icone} value={corVista} onChange={setCor} />
      </div>
    </DialogForm>
  )
}
