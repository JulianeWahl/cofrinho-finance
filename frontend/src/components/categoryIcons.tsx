import type { ReactNode } from 'react'

/**
 * Ícones das categorias, desenhados aqui (24×24, traço 1,8, currentColor), como os do resto do app.
 * A chave é o que fica salvo no banco (category.icone). O backend tem a mesma lista com um emoji
 * para cada chave (IconeCatalogo), que é o que o bot do Telegram mostra.
 */

export type CorTile = 'azul' | 'laranja' | 'turquesa' | 'amarelo' | 'rosa' | 'verde' | 'roxo' | 'cinza'

/** Cores do tile, na ordem em que aparecem para escolher. */
export const CORES_TILE: { cor: CorTile; rotulo: string }[] = [
  { cor: 'laranja', rotulo: 'Laranja' },
  { cor: 'amarelo', rotulo: 'Amarelo' },
  { cor: 'verde', rotulo: 'Verde' },
  { cor: 'turquesa', rotulo: 'Turquesa' },
  { cor: 'azul', rotulo: 'Azul' },
  { cor: 'roxo', rotulo: 'Roxo' },
  { cor: 'rosa', rotulo: 'Rosa' },
  { cor: 'cinza', rotulo: 'Cinza' },
]

interface IconeDef {
  rotulo: string
  cor: CorTile
  desenho: ReactNode
}

export const ICONES = {
  carrinho: {
    rotulo: 'Carrinho de mercado',
    cor: 'laranja',
    desenho: (
      <>
        <path d="M3 4.5h2.2l2.1 10.2h10.4l2-7.2H6.4" />
        <circle cx="9" cy="19" r="1.4" />
        <circle cx="16.5" cy="19" r="1.4" />
      </>
    ),
  },
  prato: {
    rotulo: 'Prato',
    cor: 'laranja',
    desenho: (
      <>
        <circle cx="13" cy="12" r="6" />
        <circle cx="13" cy="12" r="2.6" />
        <path d="M3 4v3.2a1 1 0 0 0 2 0V4M4 8.2V20" />
        <path d="M21.5 20V4c-1.3.9-1.8 2.8-1.8 5v3.5h1.8" />
      </>
    ),
  },
  talheres: {
    rotulo: 'Talheres',
    cor: 'laranja',
    desenho: (
      <>
        <path d="M6.5 3v5a2 2 0 0 0 4 0V3M8.5 3v18" />
        <path d="M17.5 21V3c-2 1.2-3 3.5-3 6.5V13h3" />
      </>
    ),
  },
  cafe: {
    rotulo: 'Café',
    cor: 'laranja',
    desenho: (
      <>
        <path d="M4.5 9h12v4.5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5Z" />
        <path d="M16.5 10.5h1.3a2.5 2.5 0 0 1 0 5h-1.6" />
        <path d="M8.5 3.5c-.6.8-.6 1.7 0 2.5M12.5 3.5c-.6.8-.6 1.7 0 2.5M4 21h13" />
      </>
    ),
  },
  pizza: {
    rotulo: 'Pizza',
    cor: 'laranja',
    desenho: (
      <>
        <path d="M12 21 3.5 6.5a17 17 0 0 1 17 0Z" />
        <path d="M5.3 9.6a13 13 0 0 1 13.4 0" />
        <circle cx="10.5" cy="12.5" r="1" />
        <circle cx="13.5" cy="15.5" r="1" />
      </>
    ),
  },
  bebida: {
    rotulo: 'Bebida',
    cor: 'laranja',
    desenho: (
      <>
        <path d="M5.5 8h9v11.5A1.5 1.5 0 0 1 13 21H7a1.5 1.5 0 0 1-1.5-1.5Z" />
        <path d="M14.5 10.5h2a2 2 0 0 1 2 2v2.5a2 2 0 0 1-2 2h-2" />
        <path d="M5.5 8a2.3 2.3 0 0 1 2.3-3.3 3 3 0 0 1 5 0A2.1 2.1 0 0 1 14.5 8" />
        <path d="M8.5 11.5v6M11.5 11.5v6" />
      </>
    ),
  },
  casa: {
    rotulo: 'Casa',
    cor: 'azul',
    desenho: (
      <>
        <path d="M3.5 10.5 12 4l8.5 6.5" />
        <path d="M5.5 9v10.5h13V9" />
        <path d="M10 19.5v-5h4v5" />
      </>
    ),
  },
  chave: {
    rotulo: 'Chave',
    cor: 'azul',
    desenho: (
      <>
        <circle cx="8" cy="15.5" r="4.5" />
        <path d="m11.2 12.3 8.3-8.3M16.8 6.7l2.5 2.5M14.3 9.2l2 2" />
      </>
    ),
  },
  lampada: {
    rotulo: 'Lâmpada',
    cor: 'azul',
    desenho: (
      <>
        <path d="M9 17.5h6M10 21h4" />
        <path d="M12 3a6 6 0 0 0-3.5 10.9c.4.3.5.7.5 1.1v.5h6V15c0-.4.1-.8.5-1.1A6 6 0 0 0 12 3Z" />
      </>
    ),
  },
  internet: {
    rotulo: 'Internet',
    cor: 'azul',
    desenho: (
      <>
        <path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.8 16a4.8 4.8 0 0 1 6.4 0" />
        <circle cx="12" cy="19.2" r=".9" />
      </>
    ),
  },
  recibo: {
    rotulo: 'Conta a pagar',
    cor: 'azul',
    desenho: (
      <>
        <path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21Z" />
        <path d="M9 8h6M9 11.5h6M9 15h3.5" />
      </>
    ),
  },
  ferramenta: {
    rotulo: 'Ferramenta',
    cor: 'azul',
    desenho: (
      <path d="M15 3.5a5 5 0 0 0-4.6 6.9L3.8 17a2.2 2.2 0 0 0 3.1 3.1l6.6-6.6A5 5 0 0 0 20.5 9l-3 3-3.4-.6-.6-3.4 3-3A5 5 0 0 0 15 3.5Z" />
    ),
  },
  limpeza: {
    rotulo: 'Limpeza',
    cor: 'azul',
    desenho: (
      <>
        <path d="M15.5 3 12 10" />
        <path d="M8.5 9.5 15 13l-2.5 7.5C9.5 19.5 5.5 17.5 4 14.5Z" />
        <path d="M7.5 16.5 9.5 14.5M10.5 18.5 12 16" />
      </>
    ),
  },
  carro: {
    rotulo: 'Carro',
    cor: 'turquesa',
    desenho: (
      <>
        <path d="M5 17H3.5v-4.5l2-5.2A2 2 0 0 1 7.4 6h9.2a2 2 0 0 1 1.9 1.3l2 5.2V17H19" />
        <path d="M3.5 12.5h17M9 17h6" />
        <circle cx="7" cy="17" r="2" />
        <circle cx="17" cy="17" r="2" />
      </>
    ),
  },
  combustivel: {
    rotulo: 'Combustível',
    cor: 'turquesa',
    desenho: (
      <>
        <path d="M4.5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M3 21h12M4.5 10h9" />
        <path d="M13.5 8h2a2 2 0 0 1 2 2v6.5a1.5 1.5 0 0 0 3 0V8.5L18 6" />
      </>
    ),
  },
  onibus: {
    rotulo: 'Ônibus',
    cor: 'turquesa',
    desenho: (
      <>
        <rect x="4.5" y="3" width="15" height="15" rx="3" />
        <path d="M4.5 11h15M7.5 18v2.5M16.5 18v2.5" />
        <circle cx="8" cy="14.5" r=".9" />
        <circle cx="16" cy="14.5" r=".9" />
      </>
    ),
  },
  aviao: {
    rotulo: 'Avião',
    cor: 'turquesa',
    desenho: (
      <path d="M12 2.5c1 0 1.5 1 1.5 2.5v4.5l7 4v2l-7-2v4l2 1.5v1.5l-3.5-1-3.5 1V19l2-1.5v-4l-7 2v-2l7-4V5c0-1.5.5-2.5 1.5-2.5Z" />
    ),
  },
  hospital: {
    rotulo: 'Saúde',
    cor: 'rosa',
    desenho: (
      <>
        <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
        <path d="M12 8v8M8 12h8" />
      </>
    ),
  },
  remedio: {
    rotulo: 'Remédio',
    cor: 'rosa',
    desenho: (
      <>
        <rect x="2.6" y="8.5" width="18.8" height="7" rx="3.5" transform="rotate(-45 12 12)" />
        <path d="m9.5 9.5 5 5" />
      </>
    ),
  },
  academia: {
    rotulo: 'Academia',
    cor: 'rosa',
    desenho: <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />,
  },
  beleza: {
    rotulo: 'Beleza',
    cor: 'rosa',
    desenho: (
      <>
        <rect x="7.5" y="13" width="9" height="8.5" rx="1" />
        <path d="M9.5 13V7.5l5-4V13" />
      </>
    ),
  },
  livros: {
    rotulo: 'Livros',
    cor: 'roxo',
    desenho: (
      <>
        <path d="M4 19V5a1.5 1.5 0 0 1 1.5-1.5H19v14H5.5A1.5 1.5 0 0 0 4 19a1.5 1.5 0 0 0 1.5 1.5H19" />
        <path d="M8.5 7.5h6" />
      </>
    ),
  },
  formatura: {
    rotulo: 'Estudos',
    cor: 'roxo',
    desenho: (
      <>
        <path d="m2.5 9 9.5-4.5L21.5 9 12 13.5Z" />
        <path d="M6.5 11v4.5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3V11M21.5 9v5" />
      </>
    ),
  },
  cinema: {
    rotulo: 'Cinema',
    cor: 'roxo',
    desenho: (
      <>
        <path d="M3.5 10h17v8.5A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5Z" />
        <path d="m3.3 9.8-.6-3a1.5 1.5 0 0 1 1.2-1.8l13.6-2.6a1.5 1.5 0 0 1 1.8 1.2l.5 2.6Z" />
        <path d="m7.5 4.4 2 4.6M12.5 3.5l2 4.6" />
      </>
    ),
  },
  jogo: {
    rotulo: 'Jogos',
    cor: 'roxo',
    desenho: (
      <>
        <path d="M7 7.5h10a4.5 4.5 0 0 1 4.4 5.4l-.8 4a2.5 2.5 0 0 1-4.3 1.2L14.5 16h-5l-1.8 2.1a2.5 2.5 0 0 1-4.3-1.2l-.8-4A4.5 4.5 0 0 1 7 7.5Z" />
        <path d="M7.5 10.5v3M6 12h3" />
        <circle cx="15.5" cy="11" r=".7" />
        <circle cx="17" cy="13" r=".7" />
      </>
    ),
  },
  musica: {
    rotulo: 'Música',
    cor: 'roxo',
    desenho: (
      <>
        <path d="M9 18V5.5l11-2V16" />
        <circle cx="6.5" cy="18" r="2.5" />
        <circle cx="17.5" cy="16" r="2.5" />
      </>
    ),
  },
  tv: {
    rotulo: 'TV e streaming',
    cor: 'roxo',
    desenho: (
      <>
        <rect x="3" y="6.5" width="18" height="12.5" rx="2" />
        <path d="m8.5 2.5 3.5 4 3.5-4M8 21.5h8" />
      </>
    ),
  },
  sacola: {
    rotulo: 'Compras',
    cor: 'amarelo',
    desenho: (
      <>
        <path d="M5 8h14l-1 12.5H6Z" />
        <path d="M9 10.5V7a3 3 0 0 1 6 0v3.5" />
      </>
    ),
  },
  roupa: {
    rotulo: 'Roupas',
    cor: 'amarelo',
    desenho: <path d="M9 3.5 4 5.5 2.5 10l3 1.2v9.3h13v-9.3l3-1.2L20 5.5l-5-2a3 3 0 0 1-6 0Z" />,
  },
  presente: {
    rotulo: 'Presente',
    cor: 'amarelo',
    desenho: (
      <>
        <rect x="3.5" y="8.5" width="17" height="4" rx="1" />
        <path d="M5 12.5v8h14v-8M12 8.5v12" />
        <path d="M12 8.5S10.5 4 8 4a2.2 2.2 0 0 0 0 4.5M12 8.5S13.5 4 16 4a2.2 2.2 0 0 1 0 4.5" />
      </>
    ),
  },
  cachorro: {
    rotulo: 'Cachorro',
    cor: 'amarelo',
    desenho: (
      <>
        <path d="M7 5.5 3.5 7l1 6L7 11.5M17 5.5 20.5 7l-1 6-2.5-1.5" />
        <path d="M7 5.5h10V14a5 5 0 0 1-10 0Z" />
        <circle cx="10" cy="10.5" r=".7" />
        <circle cx="14" cy="10.5" r=".7" />
        <path d="M11 14h2l-1 1.2Z" />
      </>
    ),
  },
  gato: {
    rotulo: 'Gato',
    cor: 'amarelo',
    desenho: (
      <>
        <path d="M4.5 4 8.5 8h7l4-4v9a7.5 7.5 0 0 1-15 0Z" />
        <circle cx="9.5" cy="12.5" r=".7" />
        <circle cx="14.5" cy="12.5" r=".7" />
        <path d="M11 15.5h2l-1 1.2Z" />
      </>
    ),
  },
  bebe: {
    rotulo: 'Bebê',
    cor: 'amarelo',
    desenho: (
      <>
        <path d="M9.5 8h5v11.5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2Z" />
        <path d="M10.5 8V6.5a1.5 1.5 0 0 1 3 0V8M8.5 8h7M9.5 12.5h2M9.5 16h2M12 5V2.5" />
      </>
    ),
  },
  caixa: {
    rotulo: 'Caixa',
    cor: 'amarelo',
    desenho: (
      <>
        <path d="m3.5 7.5 8.5-4 8.5 4v9L12 20.5l-8.5-4Z" />
        <path d="m3.5 7.5 8.5 4 8.5-4M12 11.5v9" />
      </>
    ),
  },
  maleta: {
    rotulo: 'Trabalho',
    cor: 'verde',
    desenho: (
      <>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 12.5h18" />
      </>
    ),
  },
  notebook: {
    rotulo: 'Notebook',
    cor: 'verde',
    desenho: (
      <>
        <rect x="5" y="4.5" width="14" height="10.5" rx="1.5" />
        <path d="M3.7 15h16.6l1.2 3.5h-19Z" />
      </>
    ),
  },
  grafico: {
    rotulo: 'Investimentos',
    cor: 'verde',
    desenho: (
      <>
        <path d="M3.5 3.5v17h17" />
        <path d="m7 15 4-4.5 3 3 5.5-6M15.5 7.5h4v4" />
      </>
    ),
  },
  dinheiro: {
    rotulo: 'Dinheiro',
    cor: 'verde',
    desenho: (
      <>
        <path d="M9.5 7.5h5c3 2 5 5.2 5 8.5 0 3-2 4.5-7.5 4.5S4.5 19 4.5 16c0-3.3 2-6.5 5-8.5Z" />
        <path d="M9.5 7.5 8 3.5h8l-1.5 4" />
        <path d="M13.8 12.2c-.4-.6-1-.9-1.8-.9-1 0-1.8.5-1.8 1.3 0 1.8 3.7.9 3.7 2.8 0 .8-.8 1.3-1.9 1.3-.8 0-1.5-.3-1.9-.9M12 10.3v1M12 16.7v1" />
      </>
    ),
  },
  banco: {
    rotulo: 'Banco',
    cor: 'verde',
    desenho: (
      <>
        <path d="M3 9.5 12 4l9 5.5Z" />
        <path d="M5.5 9.5v8M9.8 9.5v8M14.2 9.5v8M18.5 9.5v8M3 20.5h18" />
      </>
    ),
  },
  planta: {
    rotulo: 'Planta',
    cor: 'verde',
    desenho: (
      <>
        <path d="M12 21v-9" />
        <path d="M12 12c0-4 2.5-6.5 7.5-6.5 0 4-2.5 6.5-7.5 6.5Z" />
        <path d="M12 14.5c0-3.3-2-5.5-7-5.5 0 3.3 2 5.5 7 5.5Z" />
      </>
    ),
  },
  etiqueta: {
    rotulo: 'Etiqueta',
    cor: 'cinza',
    desenho: (
      <>
        <path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-6.6 6.6a1.5 1.5 0 0 1-2.1 0Z" />
        <circle cx="8" cy="8" r="1.3" />
      </>
    ),
  },
} satisfies Record<string, IconeDef>

export type IconeChave = keyof typeof ICONES

/** Ordem da grade de escolha (agrupada por assunto). */
export const CHAVES = Object.keys(ICONES) as IconeChave[]

export function chaveDoIcone(v: string | null | undefined): IconeChave {
  return v && v in ICONES ? (v as IconeChave) : 'etiqueta'
}

export function corDoTile(icone: string | null | undefined, cor: string | null | undefined): CorTile {
  if (cor && CORES_TILE.some((c) => c.cor === cor)) return cor as CorTile
  return ICONES[chaveDoIcone(icone)].cor
}
