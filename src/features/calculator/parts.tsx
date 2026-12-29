import { useVatFactor } from './vat'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Minus, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { CELL, FULL_BLEED, HEAD_CELL } from '@/components/crm-table'
import {
  ELEMENT_ORDER,
  type ElementId,
  rentFor,
  type Pick,
  type Quantities,
  type RoundOptions,
  type Totals,
} from '@/domain/scaffold'
import { amount, kg, m2, money, parseNum, rate } from '@/lib/format'
import { hasOverrides, ownQty, removedElements, type Action, type Wall } from '@/state/calc'
import { useCalc } from '@/state/calc-context'

/* ─── Поле числа ───────────────────────────────────────────────────── */

/**
 * Числове поле з чернеткою. `live` — значення йде в розрахунок з кожним
 * натисканням; інакше — на blur / Enter (коли зміна скидає ручні правки і
 * питати «скинути?» на кожну цифру не можна).
 */
export function NumberField({
  label,
  hint,
  value,
  onCommit,
  live,
  invalid,
  className,
  inputClassName,
  testId,
}: {
  label: ReactNode
  hint?: ReactNode
  value: number | null
  onCommit: (v: number | null) => void
  live: boolean
  invalid?: boolean
  className?: string
  inputClassName?: string
  testId?: string
}) {
  const id = useId()
  const [draft, setDraft] = useState(value == null ? '' : String(value).replace('.', ','))
  useEffect(() => {
    setDraft((d) => (parseNum(d) === value ? d : value == null ? '' : String(value).replace('.', ',')))
  }, [value])
  const commit = () => {
    const n = parseNum(draft)
    if (n !== value) onCommit(n)
  }
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="text-label font-medium text-fg-2">
        {label}
      </label>
      <Input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        value={draft}
        aria-invalid={invalid || undefined}
        data-testid={testId}
        className={cn('tabular-nums', inputClassName)}
        onChange={(e) => {
          setDraft(e.target.value)
          if (live) {
            const n = parseNum(e.target.value)
            if (n !== value && (n != null || e.target.value === '')) onCommit(n)
          }
        }}
        onBlur={() => !live && commit()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !live) commit()
        }}
      />
      {hint && <span className="text-label text-muted-fg">{hint}</span>}
    </div>
  )
}

/* ─── Скидання правок (Б2) ─────────────────────────────────────────── */

/**
 * Зміна розміру, округлення або комплекту (з домкратами / без) перераховує всю комплектацію.
 * Якщо в стіні є ручні правки — спершу підтвердження.
 */
export function useResetGuard() {
  const { dispatch } = useCalc()
  const [pending, setPending] = useState<{ action: Action; count: number } | null>(null)
  const guard = (wall: Wall, action: Action) => {
    if (hasOverrides(wall)) setPending({ action, count: Object.keys(wall.overrides).length })
    else dispatch(action)
  }
  const dialog = (
    <Dialog open={pending != null} onOpenChange={(o) => !o && setPending(null)}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Перерахувати комплектацію?</DialogTitle>
          <DialogDescription>
            Новий розмір або комплект перераховує склад стіни. Ручні правки ({pending?.count}) буде скинуто.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setPending(null)}>
            Залишити як є
          </Button>
          <Button
            autoFocus
            onClick={() => {
              if (pending) dispatch(pending.action)
              setPending(null)
            }}
          >
            Перерахувати
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
  return { guard, dialog }
}

/* ─── Округлення (Б3) ──────────────────────────────────────────────── */

export function RoundingPick({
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
  const k = useVatFactor()
  if (!opts) return null
  const sections = (m: number) => m / (dim === 'height' ? 2 : 3)
  if (opts.exact) {
    return (
      <p className="text-label text-muted-fg">
        Кратно секції: {sections(opts.up)} {dim === 'height' ? 'вгору' : 'вшир'}
      </p>
    )
  }
  if (opts.down == null) {
    return <p className="text-label text-muted-fg">Менше за секцію: рахуємо {opts.up} м</p>
  }
  const current = (dim === 'height' ? wall.params.heightPick : wall.params.lengthPick) ?? opts.preferred
  const label = (p: Pick, m: number) => {
    const r = rentFor(wall.params, dim, p, calc.prices)
    return (
      <span className="tabular-nums">
        {m} м{r != null && <span className="text-muted-fg"> · {money(r * k)}</span>}
      </span>
    )
  }
  return (
    <div className="flex flex-col gap-1">
      <SegmentedControl<Pick>
        size="sm"
        fullWidth
        ariaLabel={dim === 'height' ? 'Округлення висоти' : 'Округлення довжини'}
        value={current}
        onChange={onPick}
        options={[
          { value: 'down', label: label('down', opts.down), testId: `${dim}-down` },
          { value: 'up', label: label('up', opts.up), testId: `${dim}-up` },
        ]}
      />
      <span className="text-label text-muted-fg">Оренда на місяць; за замовчуванням {dim === 'height' ? 'менша висота' : 'більша довжина'}</span>
    </div>
  )
}

/**
 * Оренда за строк, як у таблиці: доба, місяць, 2 і 3 місяці. Що довший
 * строк, то дешевша доба. Сума — за весь строк по всіх стінах.
 */
export function RentTerms({ className }: { className?: string }) {
  const { total: t } = useCalc()
  const cell = (label: string, value: number | undefined, testId: string) => (
    <span className="flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="text-label text-muted-fg">{label}</span>
      <span className="text-body font-medium tabular-nums text-fg" data-testid={testId}>
        {value != null ? money(value) : '—'}
      </span>
    </span>
  )
  return (
    <div className={cn('flex flex-wrap items-baseline gap-x-6 gap-y-1', className)} data-testid="rent-terms">
      <span className="text-label font-medium text-fg-2">Оренда за строк</span>
      {cell('доба', t?.rentDay, 'rent-day')}
      {cell('місяць', t?.rentMonth, 'rent-1')}
      {cell('2 місяці', t?.rent2Months, 'rent-2')}
      {cell('3 місяці', t?.rent3Months, 'rent-3')}
    </div>
  )
}

/* ─── Підсумки ─────────────────────────────────────────────────────── */

export function TotalsTable() {
  const { calc, results, total } = useCalc()
  const many = calc.walls.length > 1
  const row = (key: string, label: ReactNode, t: Totals | null, strong = false) => (
    <tr key={key} className={cn(strong && 'bg-muted/50')}>
      <td className={cn(CELL, 'whitespace-nowrap font-medium text-fg')}>{label}</td>
      <td className={cn(CELL, 'whitespace-nowrap text-right tabular-nums')}>{t ? m2(t.area) : '—'}</td>
      <td className={cn(CELL, 'text-right tabular-nums font-semibold text-fg', strong && 'text-title')} data-testid={strong || !many ? 'rent-month' : undefined}>
        {t ? money(t.rentMonth) : '—'}
      </td>
      <td className={cn(CELL, 'whitespace-nowrap text-right tabular-nums')}>{t ? rate(t.ratePerM2Day) : '—'}</td>
      <td className={cn(CELL, 'text-right tabular-nums font-semibold text-fg', strong && 'text-title')} data-testid={strong || !many ? 'deposit' : undefined}>
        {t ? money(t.deposit) : '—'}
      </td>
      <td className={cn(CELL, 'whitespace-nowrap text-right tabular-nums')}>{t ? kg(t.weight) : '—'}</td>
      <td className={cn(CELL, 'whitespace-nowrap text-right tabular-nums')}>{t ? money(t.purchase) : '—'}</td>
      <td className={cn(CELL, 'whitespace-nowrap text-right tabular-nums')}>{t ? money(t.sale) : '—'}</td>
    </tr>
  )
  return (
    <table className={cn('w-full border-collapse [&_th]:border-t-0', FULL_BLEED)} data-testid="totals">
      <thead>
        <tr>
          <th className={HEAD_CELL}>{many ? 'Стіна' : ''}</th>
          <th className={cn(HEAD_CELL, 'text-right')}>Площа</th>
          <th className={cn(HEAD_CELL, 'text-right')}>Оренда / міс.</th>
          <th className={cn(HEAD_CELL, 'text-right')}>За м² / добу</th>
          <th className={cn(HEAD_CELL, 'text-right')}>Застава</th>
          <th className={cn(HEAD_CELL, 'text-right')}>Вага</th>
          <th className={cn(HEAD_CELL, 'text-right')}>Закупівельна</th>
          <th className={cn(HEAD_CELL, 'text-right')}>Продаж</th>
        </tr>
      </thead>
      <tbody>
        {calc.walls.map((w, i) => {
          const r = results[i]
          const size = r.height != null && r.length != null ? `${r.height} × ${r.length} м` : 'розмір не задано'
          const label = many ? `Стіна ${i + 1} · ${size}` : size
          // Стіна з помилкою рівнів не мовчить прочерками: причина прямо в рядку.
          return row(w.id, r.levelsError ? <>{label} <span className="font-normal text-danger-fg">· забагато рівнів</span></> : label, r.totals)
        })}
        {many && row('total', 'Разом', total, true)}
      </tbody>
    </table>
  )
}

/* ─── Комплектація ─────────────────────────────────────────────────── */

function QtyInput({
  value,
  base,
  name,
  onChange,
  narrow,
  disabled,
}: {
  value: number
  base: number
  name: string
  onChange: (v: number | null) => void
  narrow?: boolean
  disabled?: boolean
}) {
  const [draft, setDraft] = useState(String(value))
  // Поки поле у фокусі, набране не підміняємо: сума могла впертися в ручні кількості.
  const typing = useRef(false)
  useEffect(() => {
    if (!typing.current) setDraft((d) => (parseNum(d) === value ? d : String(value)))
  }, [value])
  return (
    <Input
      aria-label={`Кількість: ${name}`}
      disabled={disabled}
      inputMode="numeric"
      value={draft}
      className={cn('h-7 text-right tabular-nums', narrow ? 'w-14' : 'w-[4.5rem]')}
      onChange={(e) => {
        setDraft(e.target.value)
        const n = parseNum(e.target.value)
        if (n == null || n < 0 || !Number.isInteger(n)) return
        onChange(n === base ? null : n)
      }}
      onBlur={() => {
        typing.current = false
        if (parseNum(draft) !== value) setDraft(String(value))
      }}
      onFocus={(e) => {
        typing.current = true
        e.currentTarget.select()
      }}
    />
  )
}

/** −/+ біля кількості (варіант A); Shift — крок 10. */
function QtyStepper({
  value,
  base,
  name,
  onChange,
  disabled,
}: {
  value: number
  base: number
  name: string
  onChange: (v: number | null) => void
  disabled?: boolean
}) {
  const set = (n: number) => {
    const v = Math.max(0, n)
    onChange(v === base ? null : v)
  }
  return (
    <span className="inline-flex items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon"
        className="size-7"
        aria-label={`Менше: ${name}`}
        title="Shift — по 10"
        disabled={disabled || value === 0}
        onClick={(e) => set(value - (e.shiftKey ? 10 : 1))}
      >
        <Minus />
      </Button>
      <QtyInput value={value} base={base} name={name} onChange={onChange} narrow disabled={disabled} />
      <Button
        variant="ghost"
        size="icon"
        className="size-7"
        aria-label={`Більше: ${name}`}
        title="Shift — по 10"
        disabled={disabled}
        onClick={(e) => set(value + (e.shiftKey ? 10 : 1))}
      >
        <Plus />
      </Button>
    </span>
  )
}

export type QtyMode = 'input' | 'stepper' | 'readonly'

/**
 * Склад активної стіни або сума по всіх стінах. Правиться однаково: у сумі нова
 * кількість ділиться між стінами, крім тих, де її поставили вручну; кошик і каталог діють на всі стіни.
 * `qty` — як правиться кількість: інлайн-поле (0, C), −/+ (A), лише читання
 * (B, поки не ввімкнено «Редагувати склад»). `onAdd` (D) — склад можна міняти:
 * «+» на нижній межі останнього рядка відкриває каталог, кошик прибирає рядок.
 */
export function KitTable({
  mode,
  qty = 'input',
  compact,
  onAdd,
  addOpen,
}: {
  mode: 'wall' | 'all'
  qty?: QtyMode
  compact?: boolean
  onAdd?: () => void
  addOpen?: boolean
}) {
  const { calc, dispatch, results } = useCalc()
  const idx = calc.walls.findIndex((w) => w.id === calc.activeWallId)
  const wall = calc.walls[idx]
  const r = results[idx]

  // Каталог знизу звужує таблицю: тримаємо «+» і щойно доданий рядок на видноті.
  const addRef = useRef<HTMLButtonElement>(null)
  const removed = removedElements(calc.walls, results.map((x) => x.quantities != null), mode === 'wall' ? wall : undefined)
  const inKitCount = ELEMENT_ORDER.length - removed.length
  // Кількості по стінах на момент, коли почали правити рядок суми.
  const before = useRef<number[]>([])
  useEffect(() => {
    if (addOpen) addRef.current?.scrollIntoView({ block: 'end' })
  }, [addOpen, inKitCount])

  let quantities: Quantities | null
  let base: Quantities | null
  if (mode === 'all') {
    const sum = (list: (Quantities | null)[]) => {
      const known = list.filter((q): q is Quantities => q != null)
      return known.length ? (Object.fromEntries(ELEMENT_ORDER.map((id) => [id, known.reduce((s, q) => s + q[id], 0)])) as Quantities) : null
    }
    quantities = sum(results.map((x) => x.quantities))
    base = sum(results.map((x) => x.base))
  } else {
    quantities = r.quantities
    base = r.base
  }

  if (!quantities || !base) {
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <p className="max-w-sm text-body text-muted-fg">
          {r.levelsError
            ? 'Виправте кількість рівнів настилу, і комплектація порахується.'
            : 'Введіть висоту й довжину стіни — комплектація, вага й оренда з’являться тут.'}
        </p>
      </div>
    )
  }

  let sumQty = 0
  let sumWeight = 0
  let sumPrice = 0
  const rows = ELEMENT_ORDER.filter((id) => !removed.includes(id))
  for (const id of rows) {
    const n = quantities[id] ?? 0
    sumQty += n
    sumWeight += n * calc.prices.items[id].weight
    sumPrice += n * calc.prices.items[id].price
  }
  const custom = onAdd != null
  const all = mode === 'all'
  const setQty = (id: ElementId, value: number | null) =>
    dispatch(all ? { type: 'override-all', element: id, value, from: before.current } : { type: 'override', id: wall.id, element: id, value })
  const inCard = custom

  return (
    <table
      // Стіна й сума — різні таблиці: поля не переносять чернетку й пропорцію одна в одну.
      key={all ? 'all' : wall.id}
      className={cn(
        'w-full border-collapse',
        inCard
          ? '[&_tr>*:first-child:not([colspan])]:pl-3 [&_tr>*:last-child:not([colspan])]:pr-3 @max-[540px]:[&_:is(td,th):not(:first-child):not(:last-child)]:px-1.5'
          : FULL_BLEED,
      )}
      data-testid="kit"
    >
      <thead>
        <tr>
          <th className={HEAD_CELL}>Елемент</th>
          <th className={cn(HEAD_CELL, 'text-right', qty === 'stepper' ? 'w-[11rem]' : 'w-[8.5rem]', inCard && 'w-[6.5rem]')}>{qty === 'stepper' ? 'К-сть, шт.' : <span className="pr-[11px]">К-сть, шт.</span>}</th>
          <th className={cn(HEAD_CELL, 'text-right')}>Ціна</th>
          {!compact && <th className={cn(HEAD_CELL, 'text-right')}>Вага, шт.</th>}
          <th className={cn(HEAD_CELL, 'text-right')}>Вага</th>
          <th className={cn(HEAD_CELL, 'text-right')}>Сума</th>
          {custom && <th className={cn(HEAD_CELL, 'w-10')} aria-label="Прибрати" />}
        </tr>
      </thead>
      <tbody>
        {rows.map((id, i) => {
          const item = calc.prices.items[id]
          const q = quantities[id] ?? 0
          const baseQty = base[id]
          const changed = all ? calc.walls.some((w, i) => results[i].base != null && w.overrides[id] !== undefined) : wall.overrides[id] != null
          const editable = qty !== 'readonly'
          // Сума по стінах: де кількість поставили вручну, ділення її не чіпає.
          const inSum = all ? calc.walls.filter((w, i) => results[i].base != null && w.overrides[id] !== null) : []
          const own = inSum.filter((w) => ownQty(w, id) != null)
          const locked = own.length > 0 && own.length === inSum.length
          const ownNote = own.length
            ? `Поставлено вручну: ${own.map((w) => `стіна ${calc.walls.indexOf(w) + 1} — ${ownQty(w, id)} шт`).join(', ')}. ${locked ? 'Змінюйте кількість у самій стіні.' : 'Зміна суми ділиться між іншими стінами.'}`
            : undefined
          return (
            <tr key={id} data-element={id} className={cn(q === 0 && !changed && 'text-muted-fg', custom && i === rows.length - 1 && '[&>td]:pb-[18px]')}>
              <td className={cn(CELL, 'text-fg')}>
                <span className="flex min-w-0 items-center gap-2">
                  <span className={cn('min-w-0', q === 0 && !changed && 'text-muted-fg')}>{item.name.replace(/(\d) (?=мм?(?:\s|$))/g, '$1\u00a0')}</span>
                  {changed && <Badge variant="warning" title={ownNote}>змінено</Badge>}
                </span>
              </td>
              <td className={cn(CELL, 'py-1 text-right')}>
                {editable ? (
                  <span
                    className="inline-flex items-center justify-end gap-1"
                    title={ownNote}
                    onFocus={() => {
                      before.current = results.map((x) => x.quantities?.[id] ?? 0)
                    }}
                  >
                    {changed && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            aria-label={`Повернути розрахункове: ${baseQty}`}
                            onClick={() => setQty(id, null)}
                          >
                            <RotateCcw />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Повернути розрахункове: {baseQty}</TooltipContent>
                      </Tooltip>
                    )}
                    {qty === 'stepper' ? (
                      <QtyStepper
                        value={q}
                        // Сума, рівна розрахунковій, — теж ділення, а не скидання ручних правок.
                        base={all ? NaN : baseQty}
                        disabled={locked}
                        name={item.name}
                        onChange={(v) => setQty(id, v)}
                      />
                    ) : (
                      <QtyInput
                        value={q}
                        // Сума, рівна розрахунковій, — теж ділення, а не скидання ручних правок.
                        base={all ? NaN : baseQty}
                        disabled={locked}
                        name={item.name}
                        onChange={(v) => setQty(id, v)}
                      />
                    )}
                  </span>
                ) : (
                  <span className="pr-2.5 tabular-nums text-fg">{amount(q)}</span>
                )}
              </td>
              <td className={cn(CELL, 'whitespace-nowrap text-right tabular-nums')}>{money(item.price)}</td>
              {!compact && <td className={cn(CELL, 'whitespace-nowrap text-right tabular-nums')}>{item.weight.toLocaleString('uk-UA')} кг</td>}
              <td className={cn(CELL, 'whitespace-nowrap text-right tabular-nums')}>{kg(q * item.weight)}</td>
              <td className={cn(CELL, 'whitespace-nowrap text-right tabular-nums')}>{money(q * item.price)}</td>
              {custom && (
                <td className={cn(CELL, 'py-1 pl-0 text-right')}>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="-mr-2 size-7 text-muted-fg hover:bg-danger-soft hover:text-danger-fg"
                    aria-label={`Прибрати комплектуюче: ${item.name}`}
                    title={all ? 'Прибрати комплектуюче з усіх стін' : 'Прибрати комплектуюче'}
                    onClick={() => dispatch(all ? { type: 'kit-remove-all', element: id } : { type: 'kit-remove', id: wall.id, element: id })}
                  >
                    <Trash2 />
                  </Button>
                </td>
              )}
            </tr>
          )
        })}
        {custom && (
          <tr className="relative">
            <td colSpan={compact ? 6 : 7} className="h-0 border-0 p-0">
              {/* Як `HoverAddButton` під складом комплекту в оформленні оренди CRM. */}
              <button
                ref={addRef}
                type="button"
                aria-label="Додати комплектуюче"
                title="Додати комплектуюче"
                aria-expanded={addOpen}
                onClick={onAdd}
                data-testid="kit-add"
                className="absolute -top-3.5 left-1/2 scroll-mb-12 -ml-3.5 grid size-7 place-items-center rounded-full border border-border bg-card text-muted-fg shadow-md transition-colors hover:bg-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg active:scale-[0.96]"
              >
                <Plus className="size-4" aria-hidden />
              </button>
            </td>
          </tr>
        )}
        <tr className={cn(custom && '[&>td]:py-3.5')}>
          <td className={cn(CELL, 'border-b-0 font-medium text-fg')}>{inCard ? 'Разом, закупівля' : 'Разом'}</td>
          <td className={cn(CELL, 'border-b-0 text-right font-medium tabular-nums text-fg', qty === 'stepper' && 'pr-2.5')}>
            {qty === 'stepper' ? amount(sumQty) : <span className="pr-[11px]">{amount(sumQty)}</span>}
          </td>
          <td className={cn(CELL, 'border-b-0')} />
          {!compact && <td className={cn(CELL, 'border-b-0')} />}
          <td className={cn(CELL, 'border-b-0 whitespace-nowrap text-right font-medium tabular-nums text-fg')}>{kg(sumWeight)}</td>
          <td className={cn(CELL, 'border-b-0 whitespace-nowrap text-right font-medium tabular-nums text-fg')}>{money(sumPrice)}</td>
          {custom && <td className={cn(CELL, 'border-b-0')} />}
        </tr>
      </tbody>
    </table>
  )
}
