import { useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { useCalc } from '@/state/calc-context'
import { KitTable, RentTerms, TotalsTable } from './parts'
import { ParamsForm, WallTabs } from './params'
import { StalePricesCallout } from './chrome'
import { ClientCard } from './client'

/**
 * Варіант 0 — параметри + результат (docs/shape.md §6). Зліва колонка
 * параметрів активної стіни, справа підсумки й склад. База для вимірів.
 */
export function Variant0() {
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[20rem_minmax(0,1fr)]">
      <aside className="flex min-h-0 flex-col overflow-y-auto border-r border-border" aria-label="Параметри стіни">
        <ClientCard className="border-b border-border px-4 py-3" />
        <WallTabs className="border-b border-border px-4 py-2.5" />
        <div className="px-4 py-4">
          <ParamsForm />
        </div>
      </aside>
      <ResultColumn />
    </div>
  )
}

export function KitHeader({ kitMode, setKitMode, hint, allHint, className, titleClassName, tabs, hideMode }: { tabs?: ReactNode; hideMode?: boolean; kitMode: 'wall' | 'all'; setKitMode: (m: 'wall' | 'all') => void; hint?: ReactNode; /** Замість підказки про «Усі стіни». */ allHint?: ReactNode; className?: string; titleClassName?: string }) {
  const { calc } = useCalc()
  const many = calc.walls.length > 1
  const n = calc.walls.findIndex((w) => w.id === calc.activeWallId) + 1
  return (
    <div className={cn('flex shrink-0 items-center gap-3 px-5 pb-2 pt-5', className)}>
      <h2 className={cn('text-title font-semibold text-fg', titleClassName)}>Комплектація</h2>
      {tabs}
      {many && !hideMode && (
        <SegmentedControl<'wall' | 'all'>
          size="sm"
          ariaLabel="Комплектація"
          value={kitMode}
          onChange={setKitMode}
          options={[
            { value: 'wall', label: `Стіна ${n}` },
            { value: 'all', label: 'Усі стіни' },
          ]}
        />
      )}
      <span className="ml-auto text-label text-muted-fg">
        {many && !hideMode && kitMode === 'all' ? (allHint || 'Сума по стінах: зміни діляться між ними') : (hint ?? 'Кількість можна змінити: вага й гроші перерахуються')}
      </span>
    </div>
  )
}

function ResultColumn() {
  const { calc } = useCalc()
  const [kitMode, setKitMode] = useState<'wall' | 'all'>('wall')
  const many = calc.walls.length > 1
  return (
    <section className="flex min-h-0 min-w-0 flex-col" aria-label="Результат">
      <StalePricesCallout className="mx-5 mt-3" />
      <div className="shrink-0">
        <TotalsTable />
        <RentTerms className="px-5 pt-3" />
      </div>
      <KitHeader kitMode={kitMode} setKitMode={setKitMode} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <KitTable mode={many ? kitMode : 'wall'} />
      </div>
    </section>
  )
}
