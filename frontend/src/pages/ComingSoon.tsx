import { Badge, Card, EmptyState, PageHeader } from '../components/ui'

function EmBreve({
  titulo,
  subtitulo,
  vazio,
  texto,
  itens,
}: {
  titulo: string
  subtitulo: string
  vazio: string
  texto: string
  itens: string[]
}) {
  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {titulo} <Badge tone="brand">em breve</Badge>
          </span>
        }
        subtitle={subtitulo}
      />
      <Card>
        <EmptyState title={vazio}>
          <p>{texto}</p>
          <ul className="mt-4 space-y-2 text-left">
            {itens.map((i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                {i}
              </li>
            ))}
          </ul>
        </EmptyState>
      </Card>
    </>
  )
}

export function PatrimonioPage() {
  return (
    <EmBreve
      titulo="Patrimônio"
      subtitulo="Tudo o que é seu, em reais e em euros, num lugar só."
      vazio="O gatinho ainda está contando as moedas"
      texto="Esta tela está sendo preparada. Quando chegar, vai mostrar:"
      itens={[
        'Patrimônio consolidado em BRL e EUR, com a exposição a cada moeda.',
        'Investimentos conectados pelo banco ou lançados à mão.',
        'Quantos meses a sua reserva cobre e quanto sobrou para guardar.',
        'Rendimento comparado ao CDI e ao IPCA.',
      ]}
    />
  )
}

export function PotesPage() {
  return (
    <EmBreve
      titulo="Potes"
      subtitulo="Separe dinheiro para cada sonho, sem misturar com o dia a dia."
      vazio="Os potes ainda estão vazios"
      texto="Em breve você vai poder criar potes com:"
      itens={[
        'Valor-alvo e prazo (ex.: viagem em julho, R$ 6.000).',
        'Moeda própria: um pote em euros para a viagem, outro em reais.',
        'Progresso que o bot avisa: "o cofrinho notou que o pote da viagem chegou a 50%".',
      ]}
    />
  )
}
