import type { ReactNode } from 'react'

/** Cenas dos estados vazios: o gatinho do logo com um objeto do lado. */
export type Cena = 'cofrinho' | 'cartao' | 'parcelas' | 'assinaturas' | 'busca' | 'banco'

const traco = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

/** O objeto de cada cena, desenhado à direita do gatinho (x de 42 a 70). */
const OBJETO: Record<Cena, ReactNode> = {
  // pote vazio, com uma moedinha caindo
  cofrinho: (
    <>
      <circle cx="56" cy="17" r="3.2" className="fill-mascot-coin" />
      <path d="M44 28.5h24M45.5 28.5l1.8 18a2 2 0 0 0 2 1.8h13.4a2 2 0 0 0 2-1.8l1.8-18" {...traco} />
      <path d="M51 35h10" {...traco} opacity=".5" />
    </>
  ),
  cartao: (
    <>
      <rect x="42" y="26" width="27" height="18" rx="3" {...traco} />
      <path d="M42 31.5h27M46.5 39h5" {...traco} />
      <circle cx="63" cy="39" r="1.8" className="fill-mascot-coin" />
    </>
  ),
  // compra dividida em partes iguais
  parcelas: (
    <>
      <rect x="42" y="24" width="27" height="18" rx="3" {...traco} />
      <path d="M42 29.5h27" {...traco} />
      <rect x="43" y="46" width="7.5" height="3" rx="1.5" className="fill-mascot-coin" />
      <rect x="52" y="46" width="7.5" height="3" rx="1.5" {...traco} strokeWidth={1.2} />
      <rect x="61" y="46" width="7.5" height="3" rx="1.5" {...traco} strokeWidth={1.2} />
    </>
  ),
  // calendário com a seta de "todo mês"
  assinaturas: (
    <>
      <rect x="42" y="24" width="26" height="24" rx="3" {...traco} />
      <path d="M42 30.5h26M48 21.5v5M62 21.5v5" {...traco} />
      <path d="M50.5 40.5a4.5 4.5 0 1 0 1.2-4.2M50.5 34.5v2.8h2.8" {...traco} strokeWidth={1.4} />
      <circle cx="55" cy="40" r="1.3" className="fill-mascot-coin" />
    </>
  ),
  busca: (
    <>
      <circle cx="53" cy="33" r="8" {...traco} />
      <path d="m59 39 7 7" {...traco} strokeWidth={2.4} />
      <circle cx="50.5" cy="30.5" r="1.6" className="fill-mascot-coin" />
    </>
  ),
  // tomada desligada: o banco ainda não está conectado
  banco: (
    <>
      <path d="M43 36h5a4 4 0 0 0 4-4v-3h-9.5" {...traco} />
      <path d="M45 29v-4M49 29v-4" {...traco} />
      <path d="M58 29h9.5M58 37h9.5M58 27v12a2 2 0 0 0 2 2h2" {...traco} />
      <path d="m53.5 30.5 1.5-2M53.5 35.5l1.5 2" {...traco} strokeWidth={1.3} />
      <circle cx="64" cy="45" r="1.6" className="fill-mascot-coin" />
    </>
  ),
}

/** Gatinho + objeto. Decorativa (aria-hidden): o título do estado vazio já diz tudo. */
export function Ilustracao({ cena, className = 'h-16 w-20' }: { cena: Cena; className?: string }) {
  return (
    <svg viewBox="0 0 72 56" className={`text-text ${className}`} aria-hidden>
      {/* mesmo desenho do CatMark (Logo.tsx), um pouco maior, à esquerda */}
      <g transform="translate(0 15) scale(1.25)">
        <path
          d="M7.2 13.2 8.4 5.8l4.3 3.9Q16 8.8 19.3 9.7l4.3-3.9 1.2 7.4Q27 16 26.2 19.6 24.8 26 16 26T5.8 19.6Q5 16 7.2 13.2Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="13.4" y="11.6" width="5.2" height="1.5" rx=".75" className="fill-mascot-blush" />
        <path d="M10.6 17.4q1.5-1.7 3 0M18.4 17.4q1.5-1.7 3 0" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M15 19.2h2l-1 1.1Z" className="fill-mascot-blush" />
        <path d="M16 20.3q-.9 1.2-2 .5M16 20.3q.9 1.2 2 .5" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
        <circle cx="10.4" cy="20.4" r="1.3" className="fill-mascot-blush" opacity=".45" />
        <circle cx="21.6" cy="20.4" r="1.3" className="fill-mascot-blush" opacity=".45" />
      </g>
      {OBJETO[cena]}
    </svg>
  )
}
