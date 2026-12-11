import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, FileText, Pencil, Save } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { computeWall, type Pick, type RoundOptions, type Totals } from '@/domain/scaffold'
import { kg, m2, money, rate } from '@/lib/format'
import { useLab } from '@/lab/lab-state'
import type { Wall } from '@/state/calc'
import { useCalc } from '@/state/calc-context'
import { KitTable, RentTerms, useResetGuard } from './parts'
import { ParamsForm, WallTabs } from './params'
import { KpControls, KpSheet, SavedList, StalePricesCallout } from './chrome'
import { KitHeader } from './Variant0'
import { ClientCard } from './client'

/* ─── Спільне для A, B, C ──────────────────────────────────────────── */

/** Підсумки списком у рейлі (B, C): оренда й застава першими. */
export function TotalsRail({ children }: { children?: ReactNode }) {
  const { calc, results, total } = useCalc()
  const many = calc.walls.length > 1
  const idx = calc.walls.findIndex((w) => w.id === calc.activeWallId)
  const t = total
  const line = (label: string, value: ReactNode, testId?: string, strong?: boolean) => (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span className="text-label text-muted-fg">{label}</span>
      <span className={cn('tabular-nums text-body text-fg', strong && 'text-headline font-semibold')} data-testid={testId}>
        {value}
      </span>
    </div>
  )
  return (
    <div className="flex flex-col" data-testid="totals">
      <h3 className="mb-1 text-mono font-semibold uppercase tracking-wide text-muted-fg">
        {many ? `Разом · ${calc.walls.length} стіни` : 'Підсумок'}
      </h3>
      {line('Оренда / міс.', t ? money(t.rentMonth) : '—', 'rent-month', true)}
      {line('Застава', t ? money(t.deposit) : '—', 'deposit', true)}
      <div className="my-2 h-px bg-border" />
      {line('Оренда за добу', t ? money(t.rentDay) : '—', 'rent-day')}
      {line('За 2 місяці', t ? money(t.rent2Months) : '—', 'rent-2')}
      {line('За 3 місяці', t ? money(t.rent3Months) : '—', 'rent-3')}
      <div className="my-2 h-px bg-border" />
      {line('Площа', t ? m2(t.area) : '—')}
      {line('За м² / добу', t ? rate(t.ratePerM2Day) : '—')}
      {line('Вага', t ? kg(t.weight) : '—')}
      {line('Закупівельна', t ? money(t.purchase) : '—')}
      {line('Продаж', t ? money(t.sale) : '—')}
      {many && (
        <div className="mt-3 flex flex-col gap-1 border-t border-border pt-3">
          {calc.walls.map((w, i) => {
            const r = results[i]
            return (
              <div key={w.id} className={cn('flex items-baseline justify-between gap-2 text-label', i === idx ? 'text-fg' : 'text-muted-fg')}>
                <span>
                  Стіна {i + 1}
                  {r.height != null && r.length != null ? ` · ${r.height} × ${r.length} м` : ''}
                </span>
                <span className="tabular-nums">{r.totals ? money(r.totals.rentMonth) : r.levelsError ? 'помилка' : '—'}</span>
              </div>
            )
          })}
        </div>
      )}
      {children}
    </div>
  )
}

/* ─── A. Таблиця на всю ширину ─────────────────────────────────────── */

/**
 * Параметри рядком угорі, склад на всю ширину з −/+, підсумки липкою смугою
 * знизу. Округлення — поповер під полем.
 */
export function VariantA() {
  const { calc, total, setKpOpen } = useCalc()
  const [kitMode, setKitMode] = useState<'wall' | 'all'>('wall')
  const many = calc.walls.length > 1
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ClientCard inline className="shrink-0 border-b border-border px-5 py-2.5" />
      <div className="shrink-0 border-b border-border px-5 pb-3 pt-2.5">
        <WallTabs className="mb-3" />
        <ParamsForm key={calc.activeWallId} layout="row" rounding="popover" />
      </div>
      <StalePricesCallout className="mx-5 mt-3" />
      <KitHeader kitMode={kitMode} setKitMode={setKitMode} hint="−/+ змінює кількість, Shift — по 10" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <KitTable mode={many ? kitMode : 'wall'} qty="stepper" />
      </div>
      <RentTerms className="shrink-0 border-t border-border px-5 py-2" />
      <TotalsBar total={total} many={many} onKp={() => setKpOpen(true)} />
    </div>
  )
}

function TotalsBar({ total: t, many, onKp }: { total: Totals | null; many: boolean; onKp: () => void }) {
  const cell = (label: string, value: ReactNode, strong?: boolean, testId?: string) => (
    <div className="flex flex-col">
      <span className="text-label text-muted-fg">{label}</span>
      <span className={cn('tabular-nums text-body text-fg', strong && 'text-title font-semibold')} data-testid={testId}>
        {value}
      </span>
    </div>
  )
  return (
    <div className="flex shrink-0 items-center gap-7 border-t border-border-strong bg-card px-5 py-3" data-testid="totals">
      {many && <span className="text-mono font-semibold uppercase tracking-wide text-muted-fg">Разом</span>}
      {cell('Оренда / міс.', t ? money(t.rentMonth) : '—', true, 'rent-month')}
      {cell('Застава', t ? money(t.deposit) : '—', true, 'deposit')}
      {cell('Площа', t ? m2(t.area) : '—')}
      {cell('За м² / добу', t ? rate(t.ratePerM2Day) : '—')}
      {cell('Вага', t ? kg(t.weight) : '—')}
      {cell('Закупівельна', t ? money(t.purchase) : '—')}
      {cell('Продаж', t ? money(t.sale) : '—')}
      <Button className="ml-auto" onClick={onKp} data-testid="kp-open">
        <FileText />
        КП
      </Button>
    </div>
  )
}

/* ─── B. Кроки ─────────────────────────────────────────────────────── */

type Step = '1' | '2' | '3' | '4'
const STEP_BY_SCENE: Record<string, Step> = { rounding: '2', errors: '1', kp: '4', blank: '1' }

/**
 * Чотири кроки: розмір → округлення → склад → КП. Підсумки в правому рейлі,
 * як `SaleSummaryRail`. Склад лише для читання, поки не ввімкнено
 * «Редагувати склад».
 */
export function VariantB() {
  const { sceneId } = useLab()
  const { calc, kpOpen, setKpOpen } = useCalc()
  const [step, setStep] = useState<Step>(STEP_BY_SCENE[sceneId] ?? '3')
  const [editKit, setEditKit] = useState(false)
  const [kitMode, setKitMode] = useState<'wall' | 'all'>('wall')
  const many = calc.walls.length > 1

  // КП у B — це крок, а не діалог: кнопка «КП» з будь-якого місця веде на крок 4.
  useEffect(() => {
    if (kpOpen) {
      setKpOpen(false)
      setStep('4')
    }
  }, [kpOpen, setKpOpen])

  const nextLabel: Record<Step, string | null> = { '1': 'Округлення', '2': 'Склад', '3': 'КП', '4': null }
  const next = nextLabel[step]

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_20rem]">
      <section className="flex min-h-0 min-w-0 flex-col" aria-label="Кроки розрахунку">
        <div className="flex shrink-0 items-center gap-3 border-b border-border px-5 py-2.5">
          <SegmentedControl<Step>
            variant="solid"
            ariaLabel="Крок"
            value={step}
            onChange={setStep}
            options={[
              { value: '1', label: '1 · Розмір', testId: 'step-1' },
              { value: '2', label: '2 · Округлення', testId: 'step-2' },
              { value: '3', label: '3 · Склад', testId: 'step-3' },
              { value: '4', label: '4 · КП', testId: 'step-4' },
            ]}
          />
        </div>
        <StalePricesCallout className="mx-5 mt-3" />
        <div className="min-h-0 flex-1 overflow-y-auto">
          {step === '1' && (
            <div className="max-w-md px-5 py-4">
              <WallTabs className="mb-4" />
              <ParamsForm rounding="none" />
            </div>
          )}
          {step === '2' && <RoundingStep />}
          {step === '3' && (
            <>
              <KitHeader
                kitMode={kitMode}
                setKitMode={setKitMode}
                hint={editKit ? 'Кількість можна змінити' : 'Розрахована комплектація'}
              />
              <div className="flex px-5 pb-2">
                <Button variant={editKit ? 'default' : 'secondary'} size="small" onClick={() => setEditKit((v) => !v)} data-testid="edit-kit">
                  <Pencil />
                  {editKit ? 'Готово' : 'Редагувати склад'}
                </Button>
              </div>
              <KitTable mode={many ? kitMode : 'wall'} qty={editKit ? 'input' : 'readonly'} />
            </>
          )}
          {step === '4' && (
            <div className="flex flex-col gap-4 bg-muted px-5 py-4">
              <KpControls className="rounded-lg border border-border bg-card p-3" />
              <KpSheet />
            </div>
          )}
        </div>
      </section>
      <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-l border-border p-4" aria-label="Підсумки">
        <ClientCard className="border-b border-border pb-4" />
        <TotalsRail />
        <div className="sticky -bottom-4 -mx-4 -mb-4 mt-auto flex flex-col gap-2 border-t border-border bg-card p-4">
          {step !== '1' && (
            <Button variant="ghost" onClick={() => setStep(String(Number(step) - 1) as Step)}>
              <ArrowLeft />
              Назад
            </Button>
          )}
          {next && (
            <Button onClick={() => setStep(String(Number(step) + 1) as Step)} data-testid="step-next">
              {next}
              <ArrowRight />
            </Button>
          )}
        </div>
      </aside>
    </div>
  )
}

/** Крок 2: для кожного виміру картки «менше / більше» з площею, орендою, заставою. */
function RoundingStep() {
  const { calc, results } = useCalc()
  const { guard, dialog } = useResetGuard()
  const idx = calc.walls.findIndex((w) => w.id === calc.activeWallId)
  const wall = calc.walls[idx]
  const r = results[idx]
  return (
    <div className="flex flex-col gap-6 px-5 py-4">
      <WallTabs />
      <RoundingCards wall={wall} dim="height" opts={r.heightOpts} onPick={(pick) => guard(wall, { type: 'pick', id: wall.id, dim: 'height', pick })} />
      <RoundingCards wall={wall} dim="length" opts={r.lengthOpts} onPick={(pick) => guard(wall, { type: 'pick', id: wall.id, dim: 'length', pick })} />
      {dialog}
    </div>
  )
}

function RoundingCards({
  wall,
  dim,
  opts,
  onPick,
}: {
  wall: Wall
  dim: 'height' | 'length'
  opts: RoundOptions | null
  onPick: (p: Pick) => void
}) {
  const { calc } = useCalc()
  const title = dim === 'height' ? 'Висота' : 'Довжина'
  const actual = dim === 'height' ? wall.params.height : wall.params.length
  if (!opts) return <p className="text-body text-muted-fg">{title}: розмір не задано (крок 1)</p>
  const current = (dim === 'height' ? wall.params.heightPick : wall.params.lengthPick) ?? opts.preferred
  const variants: [Pick, number][] = opts.exact || opts.down == null ? [['up', opts.up]] : [['down', opts.down], ['up', opts.up]]
  return (
    <div>
      <h3 className="text-body font-semibold text-fg">
        {title} {actual} м{' '}
        <span className="font-normal text-muted-fg">
          {variants.length === 1 ? (opts.exact ? '— кратно секції' : `— менше за секцію, рахуємо ${opts.up} м`) : '— не кратно секції'}
        </span>
      </h3>
      <div className="mt-2 grid max-w-xl grid-cols-2 gap-3">
        {variants.map(([p, m]) => {
          const params = dim === 'height' ? { ...wall.params, heightPick: p } : { ...wall.params, lengthPick: p }
          const t = computeWall(params, {}, calc.prices).totals
          const active = current === p || variants.length === 1
          return (
            <button
              key={p}
              type="button"
              data-testid={`${dim}-${p}`}
              aria-pressed={active}
              onClick={() => variants.length > 1 && onPick(p)}
              className={cn(
                'flex flex-col gap-1 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg',
                active ? 'border-fg bg-card shadow-sm' : 'border-border bg-card hover:border-border-hover',
              )}
            >
              <span className="flex items-baseline justify-between">
                <span className="text-title font-semibold text-fg">{m} м</span>
                <span className="text-label text-muted-fg">{variants.length === 1 ? 'єдиний' : p === 'down' ? 'менше' : 'більше'}</span>
              </span>
              <span className="text-label text-muted-fg">{t ? m2(t.area) : 'комплектація не рахується'}</span>
              {t && (
                <span className="flex justify-between text-body tabular-nums">
                  <span>{money(t.rentMonth)} / міс.</span>
                  <span className="text-muted-fg">застава {money(t.deposit)}</span>
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ─── C. Робочий стіл зі списком ───────────────────────────────────── */

/**
 * Список збережених завжди зліва; у центрі параметри рядком і склад; праворуч
 * рейл: округлення однією карткою з різницею в грошах, підсумки, дії.
 */
export function VariantC() {
  const { calc, save, setKpOpen } = useCalc()
  const [kitMode, setKitMode] = useState<'wall' | 'all'>('wall')
  const many = calc.walls.length > 1
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[14rem_minmax(0,1fr)_17rem]">
      <SavedList />
      <section className="flex min-h-0 min-w-0 flex-col" aria-label="Розрахунок">
        <div className="shrink-0 border-b border-border px-5 pb-3 pt-2.5">
          <WallTabs className="mb-3" />
          <ParamsForm key={calc.activeWallId} layout="row" rounding="none" />
        </div>
        <StalePricesCallout className="mx-5 mt-3" />
        <KitHeader kitMode={kitMode} setKitMode={setKitMode} hint=" " />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <KitTable mode={many ? kitMode : 'wall'} compact />
        </div>
      </section>
      <aside className="flex min-h-0 flex-col gap-5 overflow-y-auto border-l border-border p-4" aria-label="Підсумки">
        <ClientCard className="border-b border-border pb-4" />
        <RoundingCard />
        <TotalsRail />
        <div className="sticky -bottom-4 -mx-4 -mb-4 mt-auto flex flex-col gap-2 border-t border-border bg-card p-4">
          <Button variant="secondary" onClick={save} data-testid="save">
            <Save />
            {calc.savedId ? 'Оновити' : 'Зберегти'}
          </Button>
          <Button onClick={() => setKpOpen(true)} data-testid="kp-open">
            <FileText />
            КП
          </Button>
        </div>
      </aside>
    </div>
  )
}

/** Одна картка округлення: перемикач по кожному виміру і різниця в грошах. */
function RoundingCard() {
  const { calc, results } = useCalc()
  const { guard, dialog } = useResetGuard()
  const idx = calc.walls.findIndex((w) => w.id === calc.activeWallId)
  const wall = calc.walls[idx]
  const r = results[idx]
  const dims: ['height' | 'length', RoundOptions | null][] = [
    ['height', r.heightOpts],
    ['length', r.lengthOpts],
  ]
  const rows = dims.filter(([, o]) => o && !o.exact && o.down != null) as ['height' | 'length', RoundOptions][]
  if (rows.length === 0) return dialog
  const cur = r.totals?.rentMonth ?? null
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3" data-testid="rounding-card">
      <h3 className="text-mono font-semibold uppercase tracking-wide text-muted-fg">Округлення до секції</h3>
      {rows.map(([dim, o]) => {
        const current = (dim === 'height' ? wall.params.heightPick : wall.params.lengthPick) ?? o.preferred
        const other: Pick = current === 'down' ? 'up' : 'down'
        const params = dim === 'height' ? { ...wall.params, heightPick: other } : { ...wall.params, lengthPick: other }
        const alt = computeWall(params, {}, calc.prices).totals?.rentMonth ?? null
        const diff = alt != null && cur != null ? alt - cur : null
        return (
          <div key={dim} className="flex flex-col gap-1">
            <span className="text-label text-fg-2">
              {dim === 'height' ? 'Висота' : 'Довжина'} {dim === 'height' ? wall.params.height : wall.params.length} м
            </span>
            <SegmentedControl<Pick>
              size="sm"
              fullWidth
              ariaLabel={dim === 'height' ? 'Округлення висоти' : 'Округлення довжини'}
              value={current}
              onChange={(pick) => guard(wall, { type: 'pick', id: wall.id, dim, pick })}
              options={[
                { value: 'down', label: `${o.down} м`, testId: `${dim}-down` },
                { value: 'up', label: `${o.up} м`, testId: `${dim}-up` },
              ]}
            />
            {diff != null && (
              <span className="text-label text-muted-fg">
                {other === 'up' ? `${o.up} м` : `${o.down} м`}: <span className="tabular-nums text-fg-2">{diff > 0 ? '+' : '−'}{money(Math.abs(diff))}</span> / міс.
              </span>
            )}
          </div>
        )
      })}
      {dialog}
    </div>
  )
}
