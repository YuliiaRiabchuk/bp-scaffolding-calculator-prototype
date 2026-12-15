import { useState } from 'react'
import { ChevronDown, Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Callout } from '@/components/ui/callout'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { computeWall, rentFor, type Kind, type Pick, type RoundOptions } from '@/domain/scaffold'
import { money } from '@/lib/format'
import type { Wall } from '@/state/calc'
import { useCalc } from '@/state/calc-context'
import { NumberField, RoundingPick, useResetGuard } from './parts'
import { useVatFactor } from './vat'

/* ─── Таби стін ────────────────────────────────────────────────────── */

/** Більше табів в один рядок панелі не вміщається: далі стіна вибирається зі списку. */
const MAX_WALL_TABS = 3

function WallSelect() {
  const { calc, dispatch } = useCalc()
  const [open, setOpen] = useState(false)
  const idx = calc.walls.findIndex((w) => w.id === calc.activeWallId)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="wall-select"
          aria-label={`Стіна ${idx + 1} з ${calc.walls.length}, вибрати іншу`}
          className="inline-flex h-7 min-w-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-border bg-card px-2.5 text-body font-medium text-fg transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg"
        >
          Стіна {idx + 1}
          <span className="font-normal text-muted-fg">з {calc.walls.length}</span>
          <ChevronDown className={cn('size-3 transition-transform duration-200 motion-reduce:transition-none', open && 'rotate-180')} aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-80 w-56 overflow-y-auto p-1">
        {calc.walls.map((w, i) => {
          const on = w.id === calc.activeWallId
          const { height, length } = w.params
          return (
            <button
              key={w.id}
              type="button"
              data-testid={`wall-opt-${i + 1}`}
              aria-pressed={on}
              onClick={() => {
                dispatch({ type: 'select-wall', id: w.id })
                setOpen(false)
              }}
              className={cn(
                'flex w-full items-center justify-between gap-3 rounded-sm px-2.5 py-2 text-left text-body transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg',
                on && 'bg-muted font-medium text-fg',
              )}
            >
              <span>Стіна {i + 1}</span>
              <span className="text-label tabular-nums text-muted-fg">{height != null && length != null ? `${height} × ${length} м` : ''}</span>
            </button>
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

export function WallTabs({ className }: { className?: string }) {
  const { calc, dispatch } = useCalc()
  const idx = calc.walls.findIndex((w) => w.id === calc.activeWallId)
  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      {calc.walls.length > MAX_WALL_TABS ? (
        <WallSelect />
      ) : (
        <SegmentedControl<string>
          size="sm"
          variant="solid"
          ariaLabel="Стіни"
          value={calc.activeWallId}
          onChange={(id) => dispatch({ type: 'select-wall', id })}
          options={calc.walls.map((w, i) => ({ value: w.id, label: `Стіна ${i + 1}` }))}
          className="min-w-0 overflow-x-auto"
        />
      )}
      <Button variant="ghost" size="small" onClick={() => dispatch({ type: 'add-wall' })} className="shrink-0" data-testid="add-wall">
        <Plus />
        Стіна
      </Button>
      {calc.walls.length > 1 && (
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto size-7 shrink-0"
          aria-label={`Видалити стіну ${idx + 1}`}
          title={`Видалити стіну ${idx + 1}`}
          onClick={() => dispatch({ type: 'remove-wall', id: calc.activeWallId })}
        >
          <Trash2 />
        </Button>
      )}
    </div>
  )
}

/* ─── Округлення поповером (варіант A) ─────────────────────────────── */

function RoundingPopover({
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
  if (!opts) return <span className="h-4" />
  if (opts.exact || opts.down == null) {
    return <span className="text-label text-muted-fg">рахуємо {opts.up} м</span>
  }
  const current = (dim === 'height' ? wall.params.heightPick : wall.params.lengthPick) ?? opts.preferred
  const chosen = current === 'down' ? opts.down : opts.up
  const rows: [Pick, number][] = [
    ['down', opts.down],
    ['up', opts.up],
  ]
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid={`${dim}-round`}
          className="inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-sm text-label font-medium text-fg-2 underline decoration-dotted underline-offset-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg"
        >
          {chosen} м, {current === 'down' ? 'менше' : 'більше'}
          <ChevronDown className="size-3" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-1">
        {rows.map(([p, m]) => {
          const r = rentFor(wall.params, dim, p, calc.prices)
          return (
            <button
              key={p}
              type="button"
              data-testid={`${dim}-${p}`}
              aria-pressed={current === p}
              onClick={() => onPick(p)}
              className={cn(
                'flex w-full items-center justify-between rounded-sm px-2.5 py-2 text-left text-body transition-colors hover:bg-muted',
                current === p && 'bg-muted font-medium text-fg',
              )}
            >
              <span>
                {m} м <span className="text-muted-fg">{p === 'down' ? 'менше' : 'більше'}</span>
              </span>
              <span className="tabular-nums">{r != null ? `${money(r)} / міс.` : '—'}</span>
            </button>
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

/* ─── Параметри стіни ──────────────────────────────────────────────── */

/**
 * Параметри активної стіни. `layout` — колонкою (0, B, C) або рядком (A).
 * `rounding` — де вибір округлення: під полем, поповером або ніде (у B це
 * окремий крок).
 */
export function ParamsForm({
  layout = 'column',
  rounding = 'inline',
}: {
  layout?: 'column' | 'row'
  rounding?: 'inline' | 'popover' | 'none'
}) {
  const { calc, dispatch, results } = useCalc()
  const { guard, dialog } = useResetGuard()
  const k = useVatFactor()
  const idx = calc.walls.findIndex((w) => w.id === calc.activeWallId)
  const wall = calc.walls[idx]
  const r = results[idx]
  const p = wall.params
  const hasOv = Object.keys(wall.overrides).length > 0
  const otherRent =
    computeWall({ ...p, kind: p.kind === 'nojacks' ? 'standard' : 'nojacks' }, {}, calc.prices).totals?.rentMonth ?? null
  const row = layout === 'row'

  const roundingFor = (dim: 'height' | 'length') => {
    const opts = dim === 'height' ? r.heightOpts : r.lengthOpts
    const onPick = (pick: Pick) => guard(wall, { type: 'pick', id: wall.id, dim, pick })
    if (rounding === 'inline') return <RoundingPick wall={wall} dim={dim} opts={opts} onPick={onPick} />
    if (rounding === 'popover') return <RoundingPopover wall={wall} dim={dim} opts={opts} onPick={onPick} />
    return null
  }

  const height = (
    <div className={cn('flex flex-col gap-2', row && 'w-28 gap-1')}>
      <NumberField
        label={row ? 'Висота, м' : 'Висота стіни, м'}
        value={p.height}
        live={!hasOv}
        testId="height"
        onCommit={(v) => guard(wall, { type: 'params', id: wall.id, patch: { height: v, heightPick: null }, reset: 'all' })}
      />
      {roundingFor('height')}
    </div>
  )
  const length = (
    <div className={cn('flex flex-col gap-2', row && 'w-28 gap-1')}>
      <NumberField
        label={row ? 'Довжина, м' : 'Довжина стіни, м'}
        value={p.length}
        live={!hasOv}
        testId="length"
        onCommit={(v) => guard(wall, { type: 'params', id: wall.id, patch: { length: v, lengthPick: null }, reset: 'all' })}
      />
      {roundingFor('length')}
    </div>
  )
  const levels = (
    <div className={cn('flex flex-col gap-2', row && 'gap-1')}>
      <div className={cn('grid grid-cols-2 gap-3', row && 'w-52')}>
        <NumberField
          label="Рівнів настилу"
          value={p.levels}
          live
          invalid={r.levelsError != null}
          testId="levels"
          onCommit={(v) => dispatch({ type: 'params', id: wall.id, patch: { levels: v ?? 0 }, reset: 'levels' })}
        />
        <NumberField
          label="Без дощок"
          value={p.levelsNoBoards}
          live
          testId="levels-no-boards"
          onCommit={(v) => dispatch({ type: 'params', id: wall.id, patch: { levelsNoBoards: v ?? 0 }, reset: 'levels' })}
        />
      </div>
      {r.levelsError && (
        <p className={cn('text-label font-medium text-danger-fg', row && 'max-w-52')} role="alert" data-testid="levels-error">
          {r.levelsError}
        </p>
      )}
    </div>
  )
  const anchors = (
    <label className={cn('flex items-center gap-2 text-body text-fg', row && 'h-8 self-start mt-[22px]')}>
      <Checkbox
        checked={p.anchors}
        onCheckedChange={(v) => dispatch({ type: 'params', id: wall.id, patch: { anchors: v === true }, reset: 'anchors' })}
      />
      Кріплення до стіни
    </label>
  )
  const kind = (
    <div className={cn('flex flex-col gap-1', row && 'w-56')}>
      <span className="text-label font-medium text-fg-2">Комплект</span>
      <SegmentedControl<Kind>
        fullWidth
        ariaLabel="Комплект"
        value={p.kind}
        onChange={(k) => guard(wall, { type: 'params', id: wall.id, patch: { kind: k }, reset: 'all' })}
        options={[
          { value: 'standard', label: 'З домкратами' },
          { value: 'nojacks', label: 'Без домкратів' },
        ]}
      />
      <span className="text-label text-muted-fg">
        {otherRent != null && (
          <>
            {p.kind === 'nojacks' ? 'З домкратами' : 'Без домкратів'}: <span className="tabular-nums text-fg-2">{money(otherRent * k)}</span> / міс.
          </>
        )}
      </span>
    </div>
  )
  const warning = r.passportWarning && (
    <Callout variant="warning" data-testid="passport-warning" className={cn(row && 'self-start')}>
      За паспортом ліса вище 10 м кріпляться до стіни
    </Callout>
  )

  if (row) {
    return (
      <div className="flex flex-wrap items-start gap-x-5 gap-y-3">
        {height}
        {length}
        {levels}
        {anchors}
        {kind}
        {warning}
        {dialog}
      </div>
    )
  }
  return (
    <div key={wall.id} className="flex flex-col gap-5">
      {height}
      {length}
      {levels}
      {anchors}
      {kind}
      {warning}
      {dialog}
    </div>
  )
}
