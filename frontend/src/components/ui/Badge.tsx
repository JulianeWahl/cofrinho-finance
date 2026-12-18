import type { ComponentType, ReactNode, SVGProps } from 'react'

export type Tone = 'neutral' | 'brand' | 'positive' | 'negative' | 'warning' | 'info'

const tones: Record<Tone, string> = {
  neutral: 'bg-fill text-text-muted',
  brand: 'bg-brand-soft text-brand-text',
  positive: 'bg-positive-soft text-positive',
  negative: 'bg-negative-soft text-negative',
  warning: 'bg-warning-soft text-warning',
  info: 'bg-info-soft text-info',
}

/** Selo curto de estado. A cor reforça, o texto é que informa. */
export function Badge({
  tone = 'neutral',
  icon: Icon,
  children,
}: {
  tone?: Tone
  icon?: ComponentType<SVGProps<SVGSVGElement>>
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-badge border border-transparent px-2 py-0.5 text-caption font-semibold ${tones[tone]}`}
    >
      {Icon && <Icon className="size-3.5 shrink-0" />}
      {children}
    </span>
  )
}
