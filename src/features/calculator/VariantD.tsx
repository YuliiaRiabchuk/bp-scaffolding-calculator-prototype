import { useState, type CSSProperties } from 'react'
import { ChevronDown, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { m2, money, rate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented-control'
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
import { useVatFactor } from './vat'
import { KitCatalogDrawer } from './KitCatalogDrawer'
import { Scaffold3D } from './scaffold3d/Scaffold3D'
import { useLab } from '@/lab/lab-state'
import { DeliveryForm, DepositField } from './money-fields'

/**
 * Варіант D — панель контрагента. Зліва об'єкт і параметри стіни, у центрі
 * підсумки й склад, справа звична бічна панель контрагента з CRM. Склад можна
 * доповнити з каталогу комплектуючих, який відкривається панеллю знизу.
 */
export function VariantD() {
  const { calc, dispatch, results } = useCalc()
  const [kitMode, setKitMode] = useState<'wall' | 'all'>('wall')
  const { sceneId } = useLab()
  const [show, setShow] = useState<'list' | '3d'>(sceneId.startsWith('view3d') ? '3d' : 'list')
  const [catalogOpen, setCatalogOpen] = useState(false)
  const [panelWidth, setPanelWidth] = usePanelWidth()
  const [leftWidth, setLeftWidth] = usePanelWidth('left')
  const many = calc.walls.length > 1
  const idx = calc.walls.findIndex((w) => w.id === calc.activeWallId)
  const wall = calc.walls[idx]
  const oneWall = !many || (show === '3d' ? calc.arrange === 'one' : kitMode === 'wall')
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
          <CardHeader title="Об'єкт">
            <SegmentedControl<'vat' | 'novat'>
              size="sm"
              ariaLabel="ПДВ"
              value={calc.vat ? 'vat' : 'novat'}
              onChange={(v) => dispatch({ type: 'vat', value: v === 'vat' })}
              options={[
                { value: 'vat', label: 'З ПДВ', testId: 'calc-vat' },
                { value: 'novat', label: 'Без ПДВ', testId: 'calc-novat' },
              ]}
            />
          </CardHeader>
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
          className={cn('flex min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-card', show === '3d' && 'min-h-[22rem] flex-1', catalogOpen && '[@media(max-height:850px)]:shrink-0')}
          data-testid="kit-card"
        >
          <KitHeader
            kitMode={kitMode}
            setKitMode={setKitMode}
            hideMode={show === '3d'}
            hint={kitActions || ' '}
            className="min-h-10 px-3 pb-1.5 pt-2"
            titleClassName="text-mono font-semibold uppercase tracking-[0.04em] text-muted-fg"
            tabs={
              <SegmentedControl<'list' | '3d'>
                size="sm"
                ariaLabel="Вигляд комплектації"
                value={show}
                onChange={(v) => {
                  if (v === show) return
                  setShow(v)
                  // «Усі стіни» у списку й на схемі — той самий вибір.
                  if (v === 'list') setKitMode(calc.arrange === 'one' ? 'wall' : 'all')
                  else {
                    setCatalogOpen(false)
                    if (many && (kitMode === 'all') !== (calc.arrange !== 'one')) dispatch({ type: 'arrange', value: kitMode === 'all' ? 'row' : 'one' })
                  }
                }}
                options={[
                  { value: 'list', label: 'Список', testId: 'kit-list' },
                  { value: '3d', label: '3D-схема', testId: 'kit-3d' },
                ]}
              />
            }
          />
          {show === '3d' ? (
            <div className="min-h-0 flex-1">
              <Scaffold3D />
            </div>
          ) : (
            <div className="min-h-0 overflow-y-auto">
              <KitTable mode={many ? kitMode : 'wall'} compact onAdd={() => setCatalogOpen(true)} addOpen={catalogOpen} />
            </div>
          )}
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

/**
 * Оренда за строком. Згорнута картка показує добу, ціну за м² / добу, заставу, доставку й площу,
 * «Усі суми» розгортає таблицю строків і продаж комплекту. Перемикач ПДВ у
 * картці «Об'єкт»: суми таблиці з ПДВ, «Без ПДВ» ділить оренду й продаж на 1,2, як у КП.
 */
function Summary() {
  const { calc, results, total: t } = useCalc()
  const [more, setMore] = useState(false)
  const many = calc.walls.length > 1
  const k = useVatFactor()
  const x = (n: number | undefined) => (n == null ? undefined : n * k)
  const terms: { name: string; sum: number | undefined; days: number; testId: string }[] = [
    { name: 'Доба', sum: x(t?.rentDay), days: 1, testId: 'rent-day' },
    { name: 'Місяць', sum: x(t?.rentMonth), days: DAYS_IN_MONTH, testId: 'rent-month' },
    { name: '2 місяці', sum: x(t?.rent2Months), days: DAYS_IN_MONTH * 2, testId: 'rent-2' },
    { name: '3 місяці', sum: x(t?.rent3Months), days: DAYS_IN_MONTH * 3, testId: 'rent-3' },
  ]
  const th = 'border-b border-border pb-1.5 text-mono font-semibold uppercase tracking-wide text-muted-fg whitespace-nowrap'
  const { on, out, back } = calc.delivery
  const deliveryLabel = out.on === back.on ? 'Доставка й вивіз' : out.on ? 'Доставка' : 'Вивіз'
  const stat = (label: string, value: string, testId?: string, big = true) => (
    <div>
      <div className="whitespace-nowrap text-label text-muted-fg">{label}</div>
      <div className={cn('flex h-7 items-center whitespace-nowrap tabular-nums', big ? 'text-title font-semibold' : 'text-body')} data-testid={testId}>
        {value}
      </div>
    </div>
  )
  const delivery = on && stat(deliveryLabel, money(deliveryCost(calc.delivery)), 'delivery-total')
  const area = stat('Площа', t ? m2(t.area) : '—', undefined, false)
  return (
    <div className="shrink-0 rounded-lg border border-border bg-card px-3 pb-3" data-testid="totals">
      <header className="flex min-h-10 items-center justify-between gap-2 pb-1.5 pt-2">
        <h2 className="text-mono font-semibold uppercase tracking-[0.04em] text-muted-fg">
          Оренда за строком{many && <span className="font-normal">, усі стіни</span>}
        </h2>
        <Button variant="ghost" size="small" aria-expanded={more} onClick={() => setMore((v) => !v)} className="-mr-1.5 h-[26px] px-1.5 text-muted-fg" data-testid="sum-more">
          {more ? 'Згорнути' : 'Усі суми'}
          <ChevronDown className={cn('transition-transform duration-200 motion-reduce:transition-none', more && 'rotate-180')} />
        </Button>
      </header>
      {more ? (
        <div className="grid grid-cols-[minmax(0,1fr)_10.5rem] gap-6 @max-[590px]:grid-cols-1 @max-[590px]:gap-3">
          <div className="min-w-0">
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
            {delivery}
            {stat('Продаж комплекту', t ? money(t.sale * k) : '—')}
            {area}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          {stat('Оренда за добу', terms[0].sum != null ? money(terms[0].sum) : '—', 'rent-day')}
          {stat('За м² / добу', terms[0].sum != null && t && t.area > 0 ? rate(terms[0].sum / t.area / terms[0].days) : '—', 'rate-m2-day')}
          <DepositField />
          {delivery}
          {area}
        </div>
      )}
      {many && (
        <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-label text-muted-fg">
          {calc.walls.map((w, i) => {
            const r = results[i]
            return (
              <span key={w.id} className={cn('whitespace-nowrap', w.id === calc.activeWallId && 'text-fg')}>
                Стіна {i + 1}
                {r.height != null && r.length != null ? ` · ${r.height} × ${r.length} м` : ''}:{' '}
                {r.levelsError ? <span className="text-danger-fg">забагато рівнів</span> : <span className="tabular-nums">{r.totals ? money(r.totals.rentMonth * k) : '—'}</span>}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}
