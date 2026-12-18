import { useId } from 'react'

/** id seguro para url(#…) no SVG (o useId do React traz caracteres que atrapalham). */
export function useSvgId(prefix: string): string {
  return `${prefix}-${useId().replace(/[^\w-]/g, '')}`
}
