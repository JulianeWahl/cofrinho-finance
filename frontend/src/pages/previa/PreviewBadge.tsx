import { IconInfo } from '../../components/icons'

/**
 * Selo das telas de prévia. Fica no topo, antes de qualquer número, e é lido primeiro
 * pelo leitor de tela: tudo nesta tela é inventado.
 */
export function PreviewBadge() {
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control border border-border bg-info-soft px-4 py-2.5 text-caption text-text">
      <span className="inline-flex items-center gap-1.5 font-semibold text-info">
        <IconInfo className="size-4" />
        Prévia: dados de exemplo
      </span>
      <span className="text-text-muted">Os números são da Ana Demo, inventados. Nada aqui vem das suas contas.</span>
    </p>
  )
}
