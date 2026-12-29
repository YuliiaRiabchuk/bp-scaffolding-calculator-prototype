import { useState, type CSSProperties } from 'react'
import { RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { hasOverrides, removedElements } from '@/state/calc'
import { useCalc } from '@/state/calc-context'
import { KitTable } from './parts'
import { ParamsForm, WallTabs } from './params'
import { StalePricesCallout } from './chrome'
import { KitHeader } from './Variant0'
import { CounterpartySidebar } from './CounterpartySidebar'
import { PanelResize, usePanelWidth } from './PanelResize'
import { CARD, CardHeader } from './CardHeader'
import { KitCatalogDrawer } from './KitCatalogDrawer'
import { Scaffold3D } from './scaffold3d/Scaffold3D'
import { useLab } from '@/lab/lab-state'
import { DeliveryForm } from './money-fields'
import { Summary } from './Summary'
import { TermCard } from './TermCard'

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
  const removed = removedElements(calc.walls, results.map((r) => r.quantities != null), oneWall ? wall : undefined).map((id) => calc.prices.items[id].name)
  const kitActions = (oneWall ? hasOverrides(wall) : calc.walls.some(hasOverrides)) && (
    <span className="flex items-center justify-end gap-3">
      {removed.length > 0 && (
        <span className="line-clamp-1 min-w-0 @max-[720px]:hidden" title={removed.join(', ')}>
          Прибрано: {removed.join(', ')}
        </span>
      )}
      <Button
        variant="secondary"
        size="small"
        className="shrink-0"
        title={[oneWall ? 'Скинути ручні правки стіни' : 'Скинути ручні правки в усіх стінах', removed.length > 0 && `Прибрано: ${removed.join(', ')}`].filter(Boolean).join('. ')}
        onClick={() => dispatch(oneWall ? { type: 'kit-reset', id: wall.id } : { type: 'kit-reset-all' })}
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
        <TermCard />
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
            allHint={kitActions}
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
      {catalogOpen && (oneWall ? results[idx].quantities : results.some((r) => r.quantities)) && <KitCatalogDrawer all={!oneWall} onClose={() => setCatalogOpen(false)} />}
    </div>
  )
}
