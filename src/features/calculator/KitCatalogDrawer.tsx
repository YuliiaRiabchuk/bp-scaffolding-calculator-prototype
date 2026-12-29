import { useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  AlignJustify,
  ArrowDown,
  ArrowUp,
  Box,
  Check,
  ChevronDown,
  Copy,
  Filter,
  Folder,
  Group,
  Layers,
  LayoutList,
  Plus,
  Search,
  Warehouse,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { toast } from '@/components/ui/toast'
import type { ElementId } from '@/domain/scaffold'
import { removedElements } from '@/state/calc'
import { money } from '@/lib/format'
import { KIT_CATEGORIES, KIT_META } from '@/mock/kit-catalog'
import { useCalc } from '@/state/calc-context'

type Density = 'comfortable' | 'compact'

const notInPrototype = (what: string) => () => toast(what, 'У прототипі список не відкривається')

/**
 * Каталог комплектуючих: панель знизу, як `ComponentBuilderDrawer` у CRM у
 * режимі прямого додавання (форма оренди). Тут лежать прибрані зі складу
 * елементи: додана позиція повертається в таблицю.
 */
/** `all` — позиція додається в усі стіни, а не в активну. */
export function KitCatalogDrawer({ onClose, all = false }: { onClose: () => void; all?: boolean }) {
  const { calc, dispatch, results } = useCalc()
  const wall = calc.walls.find((w) => w.id === calc.activeWallId)!
  const [q, setQ] = useState('')
  const [category, setCategory] = useState<number | null>(null)
  const [density, setDensity] = useState<Density>('comfortable')
  const [desc, setDesc] = useState(false)
  const [picked, setPicked] = useState<ElementId[]>([])

  const free = useMemo(() => removedElements(calc.walls, results.map((r) => r.quantities != null), all ? undefined : wall), [calc.walls, results, all, wall])
  const s = q.trim().toLowerCase()
  const list = free
    .map((id) => ({ ...calc.prices.items[id], ...KIT_META[id] }))
    .filter((it) => (category == null || it.category === category) && `${it.name} ${it.code}`.toLowerCase().includes(s))
    .sort((a, b) => a.name.localeCompare(b.name, 'uk') * (desc ? -1 : 1))
  const selection = picked.filter((id) => free.includes(id))
  const allPicked = list.length > 0 && list.every((it) => selection.includes(it.id))

  const add = (elements: ElementId[]) => {
    dispatch(all ? { type: 'kit-add-all', elements } : { type: 'kit-add', id: wall.id, elements })
    setPicked(selection.filter((id) => !elements.includes(id)))
  }
  const toggle = (id: ElementId) => setPicked(selection.includes(id) ? selection.filter((x) => x !== id) : [...selection, id])

  const slot = document.getElementById('drawer-slot')
  if (!slot) return null
  const compact = density === 'compact'

  const treeRow = (key: string, label: string, icon: ReactNode, n: number, value: number | null, strong?: boolean) => (
    <button
      key={key}
      type="button"
      aria-pressed={category === value}
      onClick={() => setCategory(value)}
      className={cn(
        'flex h-6 w-full min-w-0 items-center gap-1.5 rounded-md px-2 text-left text-body text-fg transition-colors',
        strong && 'mb-0.5 font-medium',
        category === value ? 'bg-muted ring-1 ring-inset ring-fg/25' : 'hover:bg-muted/60',
        n === 0 && category !== value && 'opacity-50',
      )}
    >
      {icon}
      <span className="min-w-0 truncate">{label}</span>
      {n > 0 && <span className="shrink-0 text-mono font-normal tabular-nums text-muted-fg">({n})</span>}
    </button>
  )

  return createPortal(
    <section
      role="dialog"
      aria-modal="false"
      aria-label="Каталог комплектуючих"
      data-testid="kit-catalog"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="relative flex h-[min(360px,48vh)] w-full flex-col overflow-hidden rounded-xl border border-border-strong bg-card animate-in fade-in slide-in-from-bottom-4 duration-200 motion-reduce:animate-none"
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-5 py-3">
        <div className="relative w-[280px]">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-fg" aria-hidden />
          <Input
            autoFocus
            aria-label="Пошук компонентів"
            placeholder="Пошук за назвою, артикулом або ID"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className={cn('h-8 pl-7', q && 'pr-7')}
            data-testid="kit-catalog-search"
          />
          {q && (
            <button
              type="button"
              aria-label="Очистити пошук"
              onClick={() => setQ('')}
              className="absolute right-2 top-1/2 grid size-4 -translate-y-1/2 place-items-center rounded-sm text-muted-fg hover:bg-muted hover:text-fg"
            >
              <X className="size-3" />
            </button>
          )}
        </div>
        <Button variant="secondary" className="h-8 px-2.5" onClick={notInPrototype('Усі склади')}>
          <Warehouse className="text-muted-fg" />
          Усі склади
          <ChevronDown className="text-muted-fg" />
        </Button>
        <Button variant="secondary" className="h-8 px-2.5" onClick={notInPrototype('Фільтри')}>
          <Filter />
          Фільтри
        </Button>
        <Button className="ml-auto" onClick={onClose} data-testid="kit-catalog-done">
          <Check />
          Готово
        </Button>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[22%_minmax(0,1fr)]">
        <nav className="overflow-y-auto border-r border-border p-2" aria-label="Категорії">
          {treeRow('all', 'Усі категорії', <Layers className="size-3.5 shrink-0 opacity-80" />, free.length, null, true)}
          {KIT_CATEGORIES.map((name, i) =>
            treeRow(name, name, <Folder className="size-3.5 shrink-0 text-muted-fg" />, free.filter((id) => KIT_META[id].category === i).length, i),
          )}
        </nav>

        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="flex h-9 shrink-0 items-center gap-2.5 border-b border-border bg-muted/30 pl-3 pr-4">
            <input
              type="checkbox"
              aria-label="Обрати все"
              title="Обрати все"
              checked={allPicked}
              disabled={list.length === 0}
              onChange={() => setPicked(allPicked ? [] : list.map((it) => it.id))}
              className="size-3.5 shrink-0 cursor-pointer accent-fg"
            />
            <span className="truncate text-mono font-medium uppercase tracking-wider text-muted-fg">
              {category == null ? 'Усі категорії' : KIT_CATEGORIES[category]}{' '}
              <span className="normal-case tracking-normal tabular-nums">({list.length})</span>
            </span>
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <Button variant="ghost" className="h-6 gap-1 px-1.5 font-normal text-muted-fg" onClick={notInPrototype('Групування')}>
                <Group />
                Без групування
              </Button>
              <span className="h-3 w-px bg-border" aria-hidden />
              <Button
                variant="ghost"
                className="h-6 gap-1 px-1.5 font-normal text-muted-fg"
                title="Змінити напрям сортування"
                onClick={() => setDesc(!desc)}
              >
                {desc ? <ArrowDown /> : <ArrowUp />}
                Назва
              </Button>
              <SegmentedControl<Density>
                size="sm"
                ariaLabel="Щільність списку"
                value={density}
                onChange={setDensity}
                options={[
                  { value: 'comfortable', title: 'Більше деталей', label: <LayoutList className="size-3.5" aria-hidden /> },
                  { value: 'compact', title: 'Менше деталей', label: <AlignJustify className="size-3.5" aria-hidden /> },
                ]}
                className="p-0"
              />
            </div>
          </div>

          <ul className={cn('min-h-0 flex-1 divide-y divide-border overflow-y-auto', selection.length > 0 && 'pb-12')}>
            {list.length === 0 && (
              <li className="p-3 text-body text-muted-fg">{free.length === 0 ? 'Усі позиції вже в комплекті' : 'Нічого не знайдено'}</li>
            )}
            {list.map((it) => {
              const weight = `${it.weight.toLocaleString('uk-UA')} кг`
              const code = (
                <span className="flex shrink-0 items-center gap-1">
                  <span className="font-mono text-mono text-muted-fg">{it.code}</span>
                  <button
                    type="button"
                    aria-label={`Копіювати код ${it.code}`}
                    title="Копіювати код"
                    onClick={() => {
                      void navigator.clipboard?.writeText(it.code)
                      toast('Код скопійовано', it.code)
                    }}
                    className="grid size-4 place-items-center rounded-sm text-muted-fg hover:bg-muted hover:text-fg"
                  >
                    <Copy className="size-3" />
                  </button>
                </span>
              )
              const stock = (
                <span className="inline-flex shrink-0 items-center gap-1 text-mono" title={`${it.stock} у наявності`}>
                  <span className="size-1.5 rounded-full bg-success" aria-hidden />
                  <span className="tabular-nums">{it.stock}</span>
                  {!compact && <span className="text-muted-fg">наявність</span>}
                </span>
              )
              return (
                <li
                  key={it.id}
                  data-catalog-row={it.id}
                  className={cn('flex items-stretch transition-colors hover:bg-muted/60', selection.includes(it.id) && 'bg-muted/40')}
                >
                  <label className="flex shrink-0 cursor-pointer items-center pl-3 pr-1">
                    <input
                      type="checkbox"
                      aria-label={`Обрати ${it.name}`}
                      checked={selection.includes(it.id)}
                      onChange={() => toggle(it.id)}
                      className="size-3.5 cursor-pointer accent-fg"
                    />
                  </label>
                  {compact ? (
                    <div className="flex min-w-0 flex-1 items-center gap-2 px-1 py-1">
                      <span className="min-w-0 truncate text-body font-medium text-fg">{it.name}</span>
                      {code}
                      {stock}
                      <span className="ml-auto shrink-0 text-mono tabular-nums text-muted-fg">{weight}</span>
                      <span className="shrink-0 text-body font-medium tabular-nums">{money(it.price)}</span>
                    </div>
                  ) : (
                    <div className="flex min-w-0 flex-1 items-center gap-3 px-1 py-1.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-md border border-border bg-muted" aria-hidden>
                        <Box className="size-4 text-muted-fg" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-body font-medium text-fg">{it.name}</div>
                        <div className="mt-0.5 flex min-w-0 items-center gap-2">
                          <span className="rounded-full bg-kind-component px-2 py-px text-mono font-medium text-kind-component-fg ring-1 ring-kind-component-ring">
                            Комплектувальне
                          </span>
                          {code}
                          {stock}
                        </div>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <div className="text-body font-medium" title="Закупівельна ціна">
                          {money(it.price)}
                        </div>
                        <div className="mt-0.5 text-mono text-muted-fg">вага {weight}</div>
                      </div>
                    </div>
                  )}
                  <div className={cn('flex shrink-0 items-center pl-1.5', compact ? 'pr-0.5' : 'pr-2')}>
                    <Button
                      variant="secondary"
                      size="icon"
                      aria-label={`Додати ${it.name}`}
                      title="Додати"
                      onClick={() => add([it.id])}
                      className={compact ? 'size-6 [&_svg]:size-3' : 'size-7'}
                    >
                      <Plus />
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      {selection.length > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center" role="region" aria-label="Масові дії">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-fg px-3 py-0.5 text-primary-fg shadow-xl">
            <span className="text-body">
              <span className="font-medium tabular-nums">{selection.length}</span> <span className="opacity-60">обрано</span>
            </span>
            <button
              type="button"
              aria-label="Зняти виділення"
              onClick={() => setPicked([])}
              className="grid size-5 place-items-center rounded-full hover:bg-white/10"
            >
              <X className="size-3.5" />
            </button>
            <span className="h-5 w-px bg-white/15" aria-hidden />
            <Button
              variant="ghost"
              size="small"
              className="text-primary-fg hover:bg-white/15 hover:text-primary-fg"
              onClick={() => add(selection)}
              data-testid="kit-catalog-add-picked"
            >
              <Plus />
              Додати ({selection.length})
            </Button>
          </div>
        </div>
      )}
    </section>,
    slot,
  )
}
