import { useState, type CSSProperties } from 'react'
import { RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { m2, money, rate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DAYS_IN_MONTH, ELEMENT_ORDER, inKit } from '@/domain/scaffold'
import { deliveryCost, hasOverrides } from '@/state/calc'
import { useCalc } from '@/state/calc-context'
import { KitTable } from './parts'
import { ParamsForm, WallTabs } from './params'
import { StalePricesCallout } from './chrome'
import { KitHeader } from './Variant0'
import { CounterpartySidebar } from './CounterpartySidebar'
import { PanelResize, usePanelWidth } from './PanelResize'
import { CARD, CardHeader } from './CardHeader'
import { KitCatalogDrawer } from './KitCatalogDrawer'
import { DeliveryForm, DepositField } from './money-fields'

/**
 * Варіант D — панель контрагента. Зліва об'єкт і параметри стіни, у центрі
 * підсумки й склад, справа звична бічна панель контрагента з CRM. Склад можна
 * доповнити з каталогу комплектуючих, який відкривається панеллю знизу.
 */
export function VariantD() {
  const { calc, dispatch, results } = useCalc()
  const [kitMode, setKitMode] = useState<'wall' | 'all'>('wall')
  const [catalogOpen, setCatalogOpen] = useState(false)
  const [panelWidth, setPanelWidth] = usePanelWidth()
  const [leftWidth, setLeftWidth] = usePanelWidth('left')
  const many = calc.walls.length > 1
  const idx = calc.walls.findIndex((w) => w.id === calc.activeWallId)
  const wall = calc.walls[idx]
  const oneWall = !many || kitMode === 'wall'
  const removed = ELEMENT_ORDER.filter((id) => !inKit(id, wall.overrides)).map((id) => calc.prices.items[id].name)
  const kitActions = oneWall && hasOverrides(wall) && (
    <span className="flex items-center justify-end gap-3">
      {removed.length > 0 && (
        <span className="line-clamp-1 min-w-0" title={removed.join(', ')}>
          Прибрано: {removed.join(', ')}
        </span>
      )}
      <Button
        variant="secondary"
        size="small"
        className="shrink-0"
        onClick={() => dispatch({ type: 'kit-reset', id: wall.id })}
        data-testid="kit-reset"
      >
        <RotateCcw />
        Повернути стандартну
      </Button>
    </span>
  )
  return (
    <div
      className="grid min-h-0 flex-1 grid-cols-[minmax(288px,var(--params-w,296px))_minmax(446px,1fr)_minmax(304px,var(--cp-w,304px))] bg-canvas min-[1600px]:grid-cols-[minmax(288px,var(--params-w,320px))_minmax(446px,1fr)_minmax(304px,var(--cp-w,24rem))]"
      style={{ ...(panelWidth && { '--cp-w': `${panelWidth}px` }), ...(leftWidth && { '--params-w': `${leftWidth}px` }) } as CSSProperties}
    >
      <div className="relative flex min-h-0 min-w-0">
      <aside className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-3 [scrollbar-width:thin]" aria-label="Параметри стіни">
        <section className={cn(CARD, 'shrink-0')}>
          <CardHeader title="Об'єкт" />
          <Input
            aria-label="Об'єкт"
            placeholder="Адреса, корпус"
            title="Пропозиція: об'єкт клієнта для пошуку й КП"
            value={calc.object}
            onChange={(e) => dispatch({ type: 'object', value: e.target.value })}
            className="mx-3 mb-3 h-8 w-[calc(100%-1.5rem)]"
            data-testid="object"
          />
        </section>
        <section className={cn(CARD, 'shrink-0')}>
          {/* Кілька стін у шапку не вміщаються: таби переходять окремим рядком. */}
          <CardHeader title="Стіни">{!many && <WallTabs className="min-w-0" />}</CardHeader>
          {many && <WallTabs className="px-3 pb-2" />}
          <div className="px-3 pb-3 pt-1">
            <ParamsForm />
          </div>
        </section>
        <DeliveryForm card className="shrink-0" />
      </aside>
      <PanelResize side="left" width={leftWidth} onChange={setLeftWidth} />
      </div>
      {/* На низькому екрані каталог лишає таблиці кілька рядків, тому гортається вся колонка. */}
      <section
        className={cn('@container flex min-h-0 min-w-0 flex-col gap-3 py-3 [scrollbar-width:thin]', catalogOpen && '[@media(max-height:850px)]:overflow-y-auto')}
        aria-label="Результат"
      >
        <StalePricesCallout />
        <Summary />
        <div
          className={cn('flex min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-card', catalogOpen && '[@media(max-height:850px)]:shrink-0')}
          data-testid="kit-card"
        >
          <KitHeader kitMode={kitMode} setKitMode={setKitMode} hint={kitActions || ' '} className="min-h-10 px-3 pb-1.5 pt-2" titleClassName="text-mono font-semibold uppercase tracking-[0.04em] text-muted-fg" />
          <div className="min-h-0 overflow-y-auto">
            <KitTable mode={many ? kitMode : 'wall'} compact onAdd={() => setCatalogOpen(true)} addOpen={catalogOpen} />
          </div>
        </div>
      </section>
      <div className="relative flex min-h-0 min-w-0">
        <CounterpartySidebar />
        <PanelResize width={panelWidth} onChange={setPanelWidth} />
      </div>
      {catalogOpen && oneWall && results[idx].quantities && <KitCatalogDrawer onClose={() => setCatalogOpen(false)} />}
    </div>
  )
}

/** Ціни за строком таблицею, поруч застава, доставка й продаж. */
function Summary() {
  const { calc, results, total: t } = useCalc()
  const many = calc.walls.length > 1
  const terms: { name: string; sum: number | undefined; days: number; testId: string }[] = [
    { name: 'Доба', sum: t?.rentDay, days: 1, testId: 'rent-day' },
    { name: 'Місяць', sum: t?.rentMonth, days: DAYS_IN_MONTH, testId: 'rent-month' },
    { name: '2 місяці', sum: t?.rent2Months, days: DAYS_IN_MONTH * 2, testId: 'rent-2' },
    { name: '3 місяці', sum: t?.rent3Months, days: DAYS_IN_MONTH * 3, testId: 'rent-3' },
  ]
  const th = 'border-b border-border pb-1.5 text-mono font-semibold uppercase tracking-wide text-muted-fg whitespace-nowrap'
  const { on, out, back } = calc.delivery
  const deliveryLabel = out.on === back.on ? 'Доставка й вивіз' : out.on ? 'Доставка' : 'Вивіз'
  return (
    <div className="shrink-0 rounded-lg border border-border bg-card px-3 pb-3" data-testid="totals">
      <div className="grid grid-cols-[minmax(0,1fr)_10.5rem] gap-6 @max-[590px]:grid-cols-1 @max-[590px]:gap-3">
        <div className="min-w-0">
          <h2 className="flex min-h-10 items-center pb-1.5 pt-2 text-mono font-semibold uppercase tracking-[0.04em] text-muted-fg">Оренда за строком{many && <span className="font-normal text-muted-fg">, усі стіни</span>}</h2>
          <table className="w-full border-separate border-spacing-0 text-body tabular-nums" data-testid="rent-terms">
            <thead>
              <tr>
                <th className={cn(th, 'text-left')}>Строк</th>
                <th className={cn(th, 'pl-2.5 text-right')}>За строк</th>
                <th className={cn(th, 'pl-2.5 text-right')}>м² / добу</th>
              </tr>
            </thead>
            <tbody>
              {terms.map((x, i) => {
                const main = x.testId === 'rent-month'
                const cell = cn('whitespace-nowrap py-1.5', i < terms.length - 1 && 'border-b border-border')
                return (
                  <tr key={x.name} className={cn(main && 'font-semibold')}>
                    <th scope="row" className={cn(cell, 'text-left', !main && 'font-normal')}>
                      {x.name}
                    </th>
                    <td className={cn(cell, 'pl-2.5 text-right')} data-testid={x.testId}>
                      {x.sum != null ? money(x.sum) : '—'}
                    </td>
                    <td className={cn(cell, 'pl-2.5 text-right', !main && 'text-muted-fg')}>{x.sum != null && t!.area > 0 ? rate(x.sum / t!.area / x.days) : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col justify-center gap-2.5 border-l border-border pl-5 @max-[590px]:flex-row @max-[590px]:flex-wrap @max-[590px]:justify-start @max-[590px]:gap-x-5 @max-[590px]:gap-y-2 @max-[590px]:border-l-0 @max-[590px]:pl-0">
          <DepositField />
          {on && (
            <div>
              <div className="whitespace-nowrap text-label text-muted-fg">{deliveryLabel}</div>
              <div className="whitespace-nowrap text-title font-semibold tabular-nums" data-testid="delivery-total">
                {money(deliveryCost(calc.delivery))}
              </div>
            </div>
          )}
          <div>
            <div className="whitespace-nowrap text-label text-muted-fg">Продаж комплекту</div>
            <div className="whitespace-nowrap text-title font-semibold tabular-nums">{t ? money(t.sale) : '—'}</div>
          </div>
          <div>
            <div className="whitespace-nowrap text-label text-muted-fg">Площа</div>
            <div className="whitespace-nowrap text-body tabular-nums">{t ? m2(t.area) : '—'}</div>
          </div>
        </div>
      </div>
      {many && (
        <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-label text-muted-fg">
          {calc.walls.map((w, i) => {
            const r = results[i]
            return (
              <span key={w.id} className={cn('whitespace-nowrap', w.id === calc.activeWallId && 'text-fg')}>
                Стіна {i + 1}
                {r.height != null && r.length != null ? ` · ${r.height} × ${r.length} м` : ''}:{' '}
                {r.levelsError ? <span className="text-danger-fg">забагато рівнів</span> : <span className="tabular-nums">{r.totals ? money(r.totals.rentMonth) : '—'}</span>}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}
