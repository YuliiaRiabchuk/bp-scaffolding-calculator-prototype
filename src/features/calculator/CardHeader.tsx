import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Шапка картки, як `FormSection` у CRM: 11 px, великі літери, справа дія. Висота однакова в усіх колонках. */
export function CardHeader({ title, children, className }: { title: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <header className={cn('flex min-h-10 items-center justify-between gap-2 px-3 pb-1.5 pt-2', className)}>
      <h2 className="text-mono font-semibold uppercase tracking-[0.04em] text-muted-fg">{title}</h2>
      {children}
    </header>
  )
}

export const CARD = 'rounded-lg border border-border bg-card'
