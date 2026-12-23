import type { Moeda } from '../api/types'
import { Segmented } from '../components/ui'
import { useScope } from './scope'

const SIMBOLO: Record<Moeda, string> = { BRL: 'R$', EUR: '€', USD: 'US$' }
const NOME: Record<Moeda, string> = { BRL: 'Reais', EUR: 'Euros', USD: 'Dólares' }

/**
 * R$ | € | US$ no topo: a tela inteira mostra uma moeda por vez. Só as moedas em que
 * há contas; com uma moeda só (ou com a conversão ligada nas Configurações), some.
 */
export function MoedaTabs() {
  const { moedas, aba, setAba, converter } = useScope()
  if (moedas.length < 2 || converter || !aba) return null
  return (
    <Segmented<Moeda>
      label="Moeda da tela"
      value={aba}
      onChange={setAba}
      options={moedas.map((m) => ({
        value: m,
        title: NOME[m],
        label: (
          <>
            <span aria-hidden>{SIMBOLO[m]}</span>
            <span className="sr-only">{NOME[m]}</span>
          </>
        ),
      }))}
    />
  )
}
