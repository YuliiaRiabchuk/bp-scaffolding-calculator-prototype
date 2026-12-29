import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { amount } from '@/lib/format'
import { CELL, HEAD_CELL } from '@/components/crm-table'
import { ELEMENT_ORDER, type ElementId } from '@/domain/scaffold'
import { useCalc } from '@/state/calc-context'
import { ELEMENT_COLOR } from './colors'
import type { SceneWall } from './scene'

/** Елементи на схемі, по два в рядку. Клік по назві виділяє свій тип на схемі. */
export function ElementsTable({ walls, focus, onFocus }: { walls: SceneWall[]; focus: ElementId | null; onFocus: (id: ElementId | null) => void }) {
  const { calc } = useCalc()
  const sum = (id: ElementId) => walls.reduce((n, w) => n + w.items[id].placed.length, 0)
  const rows = ELEMENT_ORDER.filter((id) => walls.some((w) => w.items[id].placed.length + w.items[id].missing.length > 0))
  const head = cn(HEAD_CELL, 'border-t-0')
  const cell = cn(CELL, 'py-1')
  const num = cn(cell, 'whitespace-nowrap text-right tabular-nums')
  const on = (id: ElementId) => focus === id && 'bg-accent-soft text-accent-fg'

  const name = (id: ElementId): ReactNode => (
    <button
      type="button"
      aria-pressed={focus === id}
      onClick={() => onFocus(focus === id ? null : id)}
      title={`${calc.prices.items[id].name}: виділити на схемі`}
      className="flex w-full min-w-0 items-center gap-2 rounded-sm text-left outline-none hover:underline focus-visible:ring-2 focus-visible:ring-fg"
      data-testid={`3d-${id}`}
    >
      <span className="size-2.5 shrink-0 rounded-[2px]" style={{ background: ELEMENT_COLOR[id] }} aria-hidden />
      <span className="min-w-0">{calc.prices.items[id].name}</span>
    </button>
  )

  const half = Math.ceil(rows.length / 2)
  const title = (
    <>
      <th className={head}>Елемент</th>
      <th className={cn(head, 'text-right')}>К-сть, шт.</th>
    </>
  )
  const pair = (id: ElementId | undefined, second: boolean) =>
    id ? (
      <>
        <td className={cn(cell, 'text-fg', second && 'border-l pl-4', on(id))}>{name(id)}</td>
        <td className={cn(num, 'font-medium text-fg', on(id))}>{amount(sum(id))}</td>
      </>
    ) : (
      <td className={cn(cell, 'border-l')} colSpan={2} />
    )
  return (
    <table className="w-full border-collapse" aria-label="Елементи на схемі" data-testid="3d-table">
      <thead>
        <tr>
          {title}
          {title}
        </tr>
      </thead>
      <tbody>
        {rows.slice(0, half).map((id, i) => (
          <tr key={id}>
            {pair(id, false)}
            {pair(rows[half + i], true)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
