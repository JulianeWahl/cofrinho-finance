import m128 from '../assets/mascote/gatinho-3d-128.webp'
import m256 from '../assets/mascote/gatinho-3d-256.webp'
import m384 from '../assets/mascote/gatinho-3d-384.webp'
import m512 from '../assets/mascote/gatinho-3d-512.webp'

const SRCSET = `${m128} 128w, ${m256} 256w, ${m384} 384w, ${m512} 512w`

/**
 * O gatinho 3D, para os lugares grandes (entrada, tour, vazios, erro). Nos pequenos
 * (menu, favicon) continua o CatMark de traço. É decoração: o texto ao lado diz tudo.
 */
export function Mascote({
  tamanho,
  className = '',
  prioridade = false,
}: {
  /** Largura exibida, em px: o navegador escolhe o arquivo certo para a tela. */
  tamanho: number
  /** Classes de tamanho (ex.: "size-28"), iguais ao `tamanho`. */
  className?: string
  /** Primeira coisa da tela (login): carrega logo, sem esperar. */
  prioridade?: boolean
}) {
  return (
    <img
      src={m256}
      srcSet={SRCSET}
      sizes={`${tamanho}px`}
      width={tamanho}
      height={tamanho}
      alt=""
      aria-hidden
      decoding="async"
      loading={prioridade ? 'eager' : 'lazy'}
      fetchPriority={prioridade ? 'high' : 'auto'}
      draggable={false}
      className={`select-none ${className}`}
    />
  )
}
