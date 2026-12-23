import type { CSSProperties } from 'react'

import type { Account, Moeda } from '../../api/types'
import { useScope } from '../../app/scope'
import { descreverCotacao, useRates } from '../../lib/fx'
import { formatMoney } from '../../lib/money'
import { patrimonio, totalsByCurrency } from '../../lib/patrimonio'
import { HideValuesButton } from '../HideValuesButton'
import { InfoDica, Money } from '../ui'
import { VoceTambemTem } from './VoceTambemTem'

/**
 * O card herói: o único com brilho (acabamento do gráfico 7D/1M). É a exceção à regra
 * "card não estica": ocupa sempre a altura da coluna de avisos ao lado (a grade do
 * Panorama estica essa linha) e centraliza o conteúdo na vertical.
 * `@container` deixa o valor medir a largura do card (ver `valor-heroi` no index.css).
 */
const MOLDURA = 'card-heroi @container flex h-full flex-col justify-center rounded-panel p-5 sm:p-6 lg:px-8 lg:py-7'

/** O valor grande, numa linha só: o tamanho da fonte acompanha o card e o comprimento do valor. */
function ValorHeroi({ value, currency }: { value: number; currency: Moeda }) {
  const digitos = formatMoney(value, currency).length
  return (
    <p className="valor-heroi mt-1 tabular-nums" style={{ '--digitos': digitos } as CSSProperties}>
      <Money value={value} currency={currency} />
    </p>
  )
}

const NOME_PLURAL: Record<Moeda, string> = { BRL: 'reais', EUR: 'euros', USD: 'dólares' }

/**
 * Patrimônio no topo da Visão geral: todas as contas (sem cartões). Sem conversão,
 * só a moeda da aba, grande; as outras moedas aparecem embaixo, discretas, com um
 * atalho para a aba delas. Com "Converter tudo" (Configurações), a soma convertida
 * pela cotação do app, dizendo qual cotação e o que entrou de cada moeda.
 * Não segue o filtro de conta: é o retrato do todo.
 */
export function PatrimonioHero({ accounts }: { accounts: Account[] }) {
  const { display, aba } = useScope()
  const rates = useRates()
  const totais = totalsByCurrency(accounts)
  if (totais.length === 0) return null

  // os detalhes (sem cartões, cotação usada) ficam no ⓘ ao lado do título
  const cabecalho = (detalhe: string) => (
    <div className="flex items-center gap-1">
      <h2 id="patrimonio-titulo" className="text-title text-text-muted">
        Patrimônio
      </h2>
      <InfoDica rotulo="Como o patrimônio é calculado">{detalhe}</InfoDica>
      <HideValuesButton size="sm" side="right" />
    </div>
  )

  if (display === null) {
    const daAba = totais.find(([m]) => m === aba) ?? totais[0]
    const outras = totais.filter(([m]) => m !== daAba[0])
    return (
      <section aria-labelledby="patrimonio-titulo" className={MOLDURA}>
        {cabecalho(`Soma das contas em ${NOME_PLURAL[daAba[0]]}, sem os cartões. As outras moedas aparecem à parte, sem conversão.`)}
        <ValorHeroi value={daAba[1]} currency={daAba[0]} />
        <VoceTambemTem outras={outras} />
      </section>
    )
  }

  const p = patrimonio(totais, display, rates.data)
  return (
    <section aria-labelledby="patrimonio-titulo" className={MOLDURA}>
      {cabecalho(
        'Soma das contas, sem os cartões.' +
          (p.inclui.length > 0 ? ` Convertido pela ${descreverCotacao(rates.data?.fonte, rates.data?.date)}, só para exibição. Cada lançamento continua na moeda da sua conta.` : ''),
      )}
      <ValorHeroi value={p.total} currency={p.moeda} />
      {p.inclui.length > 0 && (
        <p className="mt-1 text-body text-text-muted">
          inclui{' '}
          {p.inclui.map(([m, v], i) => (
            <span key={m}>
              {i > 0 && (i === p.inclui.length - 1 ? ' e ' : ', ')}
              <Money value={v} currency={m} className="font-semibold text-text" />
            </span>
          ))}
        </p>
      )}
      {p.semCotacao.length > 0 && (
        <p className="mt-1 text-body text-text-muted">
          {p.semCotacao.map(([m, v], i) => (
            <span key={m}>
              {i > 0 && ' e '}
              <Money value={v} currency={m} className="font-semibold text-text" />
            </span>
          ))}{' '}
          {p.semCotacao.length === 1 ? 'fica' : 'ficam'} fora da soma porque não há cotação hoje.
        </p>
      )}
    </section>
  )
}
