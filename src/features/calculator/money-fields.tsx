import { useRef, useState } from 'react'
import { CARD } from './CardHeader'
import { Pencil, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { money, parseNum } from '@/lib/format'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { deliveryCost, type Delivery, type DeliveryLeg } from '@/state/calc'
import { useCalc } from '@/state/calc-context'

/**
 * Застава: олівець при наведенні, клік відкриває поле. Enter або клік повз
 * зберігає, Esc скасовує, порожнє поле повертає розрахункову суму.
 */
export function DepositField() {
  const { calc, dispatch, total, depositCalc } = useCalc()
  const [draft, setDraft] = useState<string | null>(null)
  // Після Esc поле зникає й дає blur: зберігати тоді не треба.
  const cancelled = useRef(false)
  const save = () => {
    if (draft == null || cancelled.current) return
    const n = parseNum(draft)
    dispatch({ type: 'deposit', value: n == null || n === Math.round(depositCalc ?? 0) ? null : n })
    setDraft(null)
  }
  return (
    <div>
      <div className="whitespace-nowrap text-label text-muted-fg">Застава</div>
      <div className="flex h-7 items-center whitespace-nowrap">
        {draft != null ? (
          <>
            <Input
              autoFocus
              inputMode="numeric"
              aria-label="Застава, грн"
              data-testid="deposit-input"
              value={draft}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 7))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') save()
                if (e.key === 'Escape') {
                  cancelled.current = true
                  setDraft(null)
                }
              }}
              onBlur={save}
              className="-ml-1.5 h-7 w-24 px-1.5 text-title font-semibold tabular-nums"
            />
            <span className="ml-1.5 text-body text-muted-fg">грн</span>
          </>
        ) : total ? (
          <button
            type="button"
            title="Змінити заставу"
            aria-label={`Застава ${money(total.deposit)}, змінити`}
            data-testid="deposit-edit"
            onClick={() => {
              cancelled.current = false
              setDraft(String(Math.round(total.deposit)))
            }}
            className="group -ml-1.5 inline-flex h-7 items-center gap-1.5 rounded-md px-1.5 text-title font-semibold tabular-nums hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
          >
            <span data-testid="deposit">{money(total.deposit)}</span>
            <Pencil className="size-3 text-muted-fg opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
          </button>
        ) : (
          <span className="text-title font-semibold" data-testid="deposit">
            —
          </span>
        )}
      </div>
      {draft == null && calc.deposit != null && depositCalc != null && (
        <button
          type="button"
          title="Повернути розрахункову заставу"
          data-testid="deposit-reset"
          onClick={() => dispatch({ type: 'deposit', value: null })}
          className="-ml-1.5 inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-label tabular-nums text-muted-fg hover:bg-muted hover:text-fg"
        >
          <RotateCcw className="size-3" aria-hidden />
          повернути {money(depositCalc)}
        </button>
      )}
    </div>
  )
}

/** Доставка й вивіз: адреса одна, рейси й ціна за рейс у кожного свої. */
/** `card` — картка з шапкою, як у лівій колонці варіанта D. */
export function DeliveryForm({ className, card = false }: { className?: string; card?: boolean }) {
  const { calc, dispatch } = useCalc()
  const d = calc.delivery
  const set = (patch: Partial<Delivery>) => dispatch({ type: 'delivery', patch })
  const row = 'grid grid-cols-[minmax(0,1fr)_3.25rem_5.5rem] items-center gap-2'
  const leg = (key: 'out' | 'back', name: string) => {
    const l: DeliveryLeg = d[key]
    const num = (field: 'trips' | 'price', label: string, max: number) => (
      <Input
        inputMode="numeric"
        autoComplete="off"
        aria-label={`${name}: ${label}`}
        data-testid={`delivery-${key}-${field}`}
        disabled={!l.on}
        value={l[field] ?? ''}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => set({ [key]: { ...l, [field]: parseNum(e.target.value.replace(/\D/g, '').slice(0, max)) } })}
        className="px-2 text-right tabular-nums"
      />
    )
    return (
      <div className={row}>
        <label className="flex items-center gap-2 text-body text-fg">
          <Checkbox checked={l.on} onCheckedChange={(v) => set({ [key]: { ...l, on: v === true } })} data-testid={`delivery-${key}`} />
          {name}
        </label>
        {num('trips', 'рейсів', 2)}
        {num('price', 'ціна за рейс, грн', 6)}
      </div>
    )
  }
  return (
    <section className={cn('flex flex-col gap-3', card && CARD + ' gap-0', className)} aria-label="Доставка">
      <div className={cn('flex items-center justify-between gap-3', card && 'min-h-10 px-3 pb-1.5 pt-2')}>
        <h2 className={card ? 'text-mono font-semibold uppercase tracking-[0.04em] text-muted-fg' : 'text-body font-semibold text-fg'}>Доставка</h2>
        <SegmentedControl<'no' | 'yes'>
          size={card ? 'sm' : undefined}
          ariaLabel="Доставка"
          value={d.on ? 'yes' : 'no'}
          onChange={(v) => set({ on: v === 'yes' })}
          options={[
            { value: 'no', label: 'Ні', testId: 'delivery-no' },
            { value: 'yes', label: 'Так', testId: 'delivery-yes' },
          ]}
        />
      </div>
      {d.on && (
        <div className={cn('flex flex-col gap-3', card && 'px-3 pb-3 pt-1')}>
          <label className="flex flex-col gap-1">
            <span className="text-label font-medium text-fg-2">Адреса</span>
            <Input value={d.address} onChange={(e) => set({ address: e.target.value })} placeholder="Вулиця, будинок" className="h-8" data-testid="delivery-address" />
          </label>
          <div className="flex flex-col gap-1.5">
            <div className={cn(row, 'text-right text-label font-medium text-fg-2')}>
              <span />
              <span>Рейсів</span>
              <span className="whitespace-nowrap">За рейс, грн</span>
            </div>
            {leg('out', 'Доставка')}
            {leg('back', 'Вивіз')}
          </div>
          <div className="flex items-baseline justify-between gap-3 text-body">
            <span className="text-muted-fg">Разом</span>
            <span className="font-semibold tabular-nums" data-testid="delivery-sum">
              {money(deliveryCost(d))}
            </span>
          </div>
        </div>
      )}
    </section>
  )
}
