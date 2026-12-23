/**
 * Ícones das categorias: cada chave é uma ilustração 3D de gatinho (assets/categorias) com o
 * nome dela. A chave é o que fica salvo no banco (category.icone). O backend tem a mesma lista
 * com um emoji para cada chave (IconeCatalogo), que é o que o bot do Telegram mostra.
 * Não há mais cor por categoria: as ilustrações já têm a cor padrão (a coluna cor fica no
 * banco, sem uso).
 */
export const ICONES = {
  carrinho: { rotulo: 'Carrinho de mercado' },
  prato: { rotulo: 'Prato' },
  talheres: { rotulo: 'Talheres' },
  cafe: { rotulo: 'Café' },
  pizza: { rotulo: 'Pizza' },
  bebida: { rotulo: 'Bebida' },
  casa: { rotulo: 'Casa' },
  chave: { rotulo: 'Chave' },
  lampada: { rotulo: 'Lâmpada' },
  internet: { rotulo: 'Internet' },
  recibo: { rotulo: 'Conta a pagar' },
  ferramenta: { rotulo: 'Ferramenta' },
  limpeza: { rotulo: 'Limpeza' },
  carro: { rotulo: 'Carro' },
  combustivel: { rotulo: 'Combustível' },
  onibus: { rotulo: 'Ônibus' },
  aviao: { rotulo: 'Avião' },
  hospital: { rotulo: 'Saúde' },
  remedio: { rotulo: 'Remédio' },
  academia: { rotulo: 'Academia' },
  beleza: { rotulo: 'Beleza' },
  livros: { rotulo: 'Livros' },
  formatura: { rotulo: 'Estudos' },
  cinema: { rotulo: 'Cinema' },
  jogo: { rotulo: 'Jogos' },
  musica: { rotulo: 'Música' },
  tv: { rotulo: 'TV e streaming' },
  sacola: { rotulo: 'Compras' },
  roupa: { rotulo: 'Roupas' },
  presente: { rotulo: 'Presente' },
  cachorro: { rotulo: 'Cachorro' },
  gato: { rotulo: 'Gato' },
  bebe: { rotulo: 'Bebê' },
  caixa: { rotulo: 'Caixa' },
  maleta: { rotulo: 'Trabalho' },
  notebook: { rotulo: 'Notebook' },
  grafico: { rotulo: 'Investimentos' },
  dinheiro: { rotulo: 'Dinheiro' },
  banco: { rotulo: 'Banco' },
  planta: { rotulo: 'Planta' },
  etiqueta: { rotulo: 'Etiqueta' },
} as const satisfies Record<string, { rotulo: string }>

export type IconeChave = keyof typeof ICONES

/** Ordem da grade de escolha (agrupada por assunto). */
export const CHAVES = Object.keys(ICONES) as IconeChave[]

/** Chave válida; sem ícone ou com um que não existe mais, a etiqueta (a de "Outros"). */
export function chaveDoIcone(v: string | null | undefined): IconeChave {
  return v && v in ICONES ? (v as IconeChave) : 'etiqueta'
}
