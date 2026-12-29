import { useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, BookOpen, FileText, List, Plus, Printer, Save, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Callout } from '@/components/ui/callout'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { toast } from '@/components/ui/toast'
import { CELL, FULL_BLEED, HEAD_CELL } from '@/components/crm-table'
import { ELEMENT_ORDER, rentForTerm, vatFactor, type Catalog, type ElementId } from '@/domain/scaffold'
import { amount, m2, money, parseNum } from '@/lib/format'
import { useLab } from '@/lab/lab-state'
import type { SavedCalc } from '@/mock/saved'
import { legCost, TODAY } from '@/state/calc'
import { calcTotals, useCalc } from '@/state/calc-context'
import { NumberField } from './parts'
import { useSchemeImage } from './scaffold3d/SchemeImage'
import { useVatFactor } from './vat'

export const dateUa = (iso: string) => iso.split('-').reverse().join('.')

/* ─── Дії шапки ────────────────────────────────────────────────────── */

export function HeaderActions({ kp = true, saved = true, saveBtn = true }: { kp?: boolean; saved?: boolean; saveBtn?: boolean }) {
  const { save, setView, setKpOpen, calc } = useCalc()
  return (
    <div className="ml-auto flex shrink-0 items-center gap-2">
      {saved && (
        <Button variant="ghost" onClick={() => setView('saved')} data-testid="open-saved">
          <List />
          Реєстр КП
        </Button>
      )}
      <Button variant="ghost" onClick={() => setView('catalog')} data-testid="open-catalog">
        <BookOpen />
        Довідник цін
      </Button>
      {kp && (
        <Button variant="secondary" onClick={() => setKpOpen(true)} data-testid="kp-open">
          <FileText />
          КП
        </Button>
      )}
      {saveBtn && (
        <Button onClick={save} data-testid="save">
          <Save />
          {calc.savedId ? 'Оновити' : 'Зберегти'}
        </Button>
      )}
    </div>
  )
}

/** Підпис збереженого розрахунку поруч із полем клієнта. */
export function SavedMark() {
  const { calc } = useCalc()
  if (!calc.savedId || !calc.savedAt) return null
  return (
    <span className="shrink-0 text-label text-muted-fg" data-testid="saved-mark">
      {calc.savedId} · збережено {dateUa(calc.savedAt)}
    </span>
  )
}

/* ─── Ціни змінились (А3, варіант б) ───────────────────────────────── */

export function StalePricesCallout({ className }: { className?: string }) {
  const { calc, catalog, stalePrices, dispatch, total } = useCalc()
  const f = useVatFactor()
  const next = useMemo(() => (stalePrices ? calcTotals(calc.walls, catalog) : null), [stalePrices, calc.walls, catalog])
  if (!stalePrices) return null
  return (
    <div className={className}>
    <Callout
      variant="information"
      data-testid="stale-prices"
      action={
        <Button
          size="small"
          variant="secondary"
          data-testid="reprice"
          onClick={() => {
            dispatch({ type: 'reprice', prices: catalog })
            toast('Перераховано за поточними цінами', next ? `Оренда ${money(next.rentMonth * f)} / міс.` : undefined)
          }}
        >
          Перерахувати за поточними цінами
        </Button>
      }
    >
      Суми за цінами на {calc.savedAt ? dateUa(calc.savedAt) : 'дату збереження'}. У довіднику ціни змінились
      {next && total && (
        <>
          : оренда стане <span className="tabular-nums">{money(next.rentMonth * f)}</span> замість{' '}
          <span className="tabular-nums">{money(total.rentMonth * f)}</span>
        </>
      )}
    </Callout>
    </div>
  )
}

/* ─── Збережені ────────────────────────────────────────────────────── */

function useSavedSearch() {
  const { saved } = useCalc()
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? saved.filter((x) => `${x.client} ${x.object} ${x.id} ${x.manager}`.toLowerCase().includes(s)) : saved
  }, [saved, q])
  return { q, setQ, list, total: saved.length }
}

function wallsLabel(s: SavedCalc) {
  return s.walls.map((w) => `${w.params.height ?? '—'} × ${w.params.length ?? '—'}`).join(', ')
}

function SearchField({ value, onChange, className }: { value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-fg" aria-hidden />
      <Input
        aria-label="Пошук: клієнт / об'єкт"
        placeholder="Клієнт / об'єкт"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-8"
        data-testid="saved-search"
      />
    </div>
  )
}

/** Реєстр збережених на всю ширину (варіанти 0, A, B), як реєстр оренд. */
export function SavedRegistry({ onBack }: { onBack?: () => void }) {
  const { open, startNew } = useCalc()
  const { q, setQ, list, total } = useSavedSearch()
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-3 px-5 py-3">
        {onBack && (
          <Button variant="ghost" size="small" onClick={onBack}>
            <ArrowLeft />
            До розрахунку
          </Button>
        )}
        <h2 className="text-title font-semibold text-fg">Реєстр КП</h2>
        <span className="text-mono tabular-nums text-muted-fg">{total}</span>
        <SearchField value={q} onChange={setQ} className="ml-4 w-80" />
        <Button className="ml-auto" onClick={startNew} data-testid="new-calc">
          <Plus />
          Новий розрахунок
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {list.length === 0 ? (
          <div className="grid h-full place-items-center p-8 text-center">
            <p className="max-w-sm text-body text-muted-fg">
              {total === 0
                ? 'Збережених розрахунків ще немає. Порахуйте стіну й натисніть «Зберегти» — розрахунок з’явиться тут.'
                : `За «${q}» нічого не знайдено. Шукайте за клієнтом, об’єктом або номером.`}
            </p>
          </div>
        ) : (
          <table className={cn('w-full border-collapse', FULL_BLEED)} data-testid="saved-table">
            <thead>
              <tr>
                <th className={HEAD_CELL}>№</th>
                <th className={HEAD_CELL}>Клієнт / об’єкт</th>
                <th className={HEAD_CELL}>Стіни, м</th>
                <th className={cn(HEAD_CELL, 'text-right')}>Площа</th>
                <th className={cn(HEAD_CELL, 'text-right')}>Оренда / міс.</th>
                <th className={cn(HEAD_CELL, 'text-right')}>Застава</th>
                <th className={HEAD_CELL}>Менеджер</th>
                <th className={HEAD_CELL}>Збережено</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => {
                const t = calcTotals(s.walls, s.prices)
                return (
                  <tr
                    key={s.id}
                    tabIndex={0}
                    data-testid="saved-row"
                    onClick={() => open(s)}
                    onKeyDown={(e) => e.key === 'Enter' && open(s)}
                    className="cursor-pointer transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
                  >
                    <td className={cn(CELL, 'whitespace-nowrap font-mono text-mono text-muted-fg')}>{s.id}</td>
                    <td className={cn(CELL, 'text-fg')}>
                      <span className="font-medium">{s.client || 'Без клієнта'}</span>
                      {s.object && <span className="text-muted-fg">, {s.object}</span>}
                    </td>
                    <td className={cn(CELL, 'tabular-nums')}>{wallsLabel(s)}</td>
                    <td className={cn(CELL, 'text-right tabular-nums')}>{t ? m2(t.area) : '—'}</td>
                    <td className={cn(CELL, 'text-right font-semibold tabular-nums text-fg')}>{t ? money(t.rentMonth) : '—'}</td>
                    <td className={cn(CELL, 'text-right tabular-nums')}>{t ? money(s.deposit ?? t.deposit) : '—'}</td>
                    <td className={cn(CELL, 'whitespace-nowrap')}>{s.manager}</td>
                    <td className={cn(CELL, 'whitespace-nowrap tabular-nums')}>{dateUa(s.savedAt)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

/** Колонка-список збережених з пошуком (варіант C). */
export function SavedList() {
  const { open, startNew, calc } = useCalc()
  const { q, setQ, list, total } = useSavedSearch()
  return (
    <aside className="flex min-h-0 flex-col border-r border-border" aria-label="Реєстр КП">
      <div className="flex shrink-0 flex-col gap-2 border-b border-border px-3 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-body font-semibold text-fg">Реєстр КП</h2>
          <span className="text-mono tabular-nums text-muted-fg">{total}</span>
          <Button size="small" variant="secondary" className="ml-auto" onClick={startNew} data-testid="new-calc">
            <Plus />
            Новий
          </Button>
        </div>
        <SearchField value={q} onChange={setQ} />
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto" data-testid="saved-table">
        {list.length === 0 && (
          <li className="px-3 py-6 text-center text-label text-muted-fg">
            {total === 0 ? 'Збережених ще немає. «Зберегти» покладе розрахунок сюди.' : 'Нічого не знайдено'}
          </li>
        )}
        {list.map((s) => {
          const t = calcTotals(s.walls, s.prices)
          const active = calc.savedId === s.id
          return (
            <li key={s.id}>
              <button
                type="button"
                data-testid="saved-row"
                aria-current={active || undefined}
                onClick={() => open(s)}
                className={cn(
                  'flex w-full flex-col gap-0.5 border-b border-border px-3 py-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none',
                  active && 'bg-muted',
                )}
              >
                <span className="line-clamp-2 text-body font-medium text-fg">
                  {s.client || 'Без клієнта'}
                  {s.object && <span className="font-normal text-muted-fg">, {s.object}</span>}
                </span>
                <span className="flex items-center gap-2 text-label text-muted-fg">
                  <span className="tabular-nums">{dateUa(s.savedAt)}</span>
                  <span className="truncate">{wallsLabel(s)} м</span>
                  <span className="ml-auto shrink-0 tabular-nums text-fg-2">{t ? money(t.rentMonth) : '—'}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}

/* ─── Довідник директора ───────────────────────────────────────────── */

function PriceInput({ value, onCommit, label, step }: { value: number; onCommit: (v: number) => void; label: string; step?: string }) {
  const [draft, setDraft] = useState(String(value).replace('.', ','))
  return (
    <Input
      aria-label={label}
      inputMode="decimal"
      value={draft}
      step={step}
      className="ml-auto h-7 w-24 text-right tabular-nums"
      onChange={(e) => {
        setDraft(e.target.value)
        const n = parseNum(e.target.value)
        if (n != null && n >= 0) onCommit(n)
      }}
      onFocus={(e) => e.currentTarget.select()}
    />
  )
}

export function CatalogPage({ onBack }: { onBack: () => void }) {
  const { catalog, setCatalog } = useCalc()
  const { role } = useLab()
  const director = role === 'director'
  const setItem = (id: ElementId, patch: Partial<Catalog['items'][ElementId]>) =>
    setCatalog({ ...catalog, items: { ...catalog.items, [id]: { ...catalog.items[id], ...patch } } })
  const param = (label: string, key: 'paybackMonths' | 'saleMarkup' | 'depositPer100', unit: string): ReactNode => (
    <div className="flex items-center gap-3 border-b border-border py-2">
      <span className="text-body text-fg">{label}</span>
      {director ? (
        <PriceInput label={label} value={catalog[key]} onCommit={(v) => setCatalog({ ...catalog, [key]: v })} />
      ) : (
        <span className="ml-auto tabular-nums text-fg">{catalog[key].toLocaleString('uk-UA')}</span>
      )}
      <span className="w-10 text-label text-muted-fg">{unit}</span>
    </div>
  )
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="catalog-page">
      <div className="flex shrink-0 items-center gap-3 px-5 py-3">
        <Button variant="ghost" size="small" onClick={onBack}>
          <ArrowLeft />
          До розрахунку
        </Button>
        <h2 className="text-title font-semibold text-fg">Довідник цін</h2>
        {director ? <Badge variant="accent">редагує директор</Badge> : <Badge>лише читання</Badge>}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_20rem] gap-8 overflow-y-auto px-5 pb-6">
        <table className="w-full self-start border-collapse [&_tr>*:first-child]:pl-0">
          <thead>
            <tr>
              <th className={HEAD_CELL}>Елемент</th>
              <th className={cn(HEAD_CELL, 'text-right')}>Закупівельна ціна, грн</th>
              <th className={cn(HEAD_CELL, 'text-right')}>Вага, кг</th>
            </tr>
          </thead>
          <tbody>
            {ELEMENT_ORDER.map((id) => {
              const it = catalog.items[id]
              return (
                <tr key={id} data-catalog={id}>
                  <td className={cn(CELL, 'text-fg')}>
                    {it.name}
                  </td>
                  <td className={cn(CELL, 'py-1 text-right tabular-nums')}>
                    {director ? <PriceInput label={`Ціна: ${it.name}`} value={it.price} onCommit={(v) => setItem(id, { price: v })} /> : amount(it.price)}
                  </td>
                  <td className={cn(CELL, 'py-1 text-right tabular-nums')}>
                    {director ? (
                      <PriceInput label={`Вага: ${it.name}`} value={it.weight} onCommit={(v) => setItem(id, { weight: v })} />
                    ) : (
                      it.weight.toLocaleString('uk-UA')
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <div className="flex flex-col gap-4 self-start pt-1">
          <div>
            <h3 className="mb-1 text-mono font-semibold uppercase tracking-wide text-muted-fg">Розрахунок грошей</h3>
            {param('Окупність, за добу', 'paybackMonths', 'міс.')}
            {param('Націнка продажу', 'saleMarkup', '×')}
            {param('Застава за 100 м²', 'depositPer100', 'грн')}
          </div>
          <p className="text-label text-muted-fg">
            Оренда за місяць, 2 і 3 місяці рахується з окупністю на 1, 2 і 3 місяці більшою. Ціни заводу-виробника. Нові ціни беруть нові розрахунки; збережені тримають ціни на дату збереження, поки менеджер не
            перерахує їх.
          </p>
        </div>
      </div>
    </div>
  )
}

/* ─── КП ───────────────────────────────────────────────────────────── */

export function KpControls({ className }: { className?: string }) {
  const { calc, dispatch } = useCalc()
  return (
    <div className={cn('flex flex-wrap items-end gap-4', className)}>
      <NumberField
        label="Термін, діб"
        value={calc.termDays}
        live
        className="w-28"
        testId="kp-term"
        onCommit={(v) => v != null && v > 0 && dispatch({ type: 'term', value: Math.round(v) })}
      />
      <div className="flex flex-col gap-1">
        <span className="text-label font-medium text-fg-2">Ціни в КП</span>
        <SegmentedControl<'vat' | 'novat'>
          ariaLabel="ПДВ"
          value={calc.vat ? 'vat' : 'novat'}
          onChange={(v) => dispatch({ type: 'vat', value: v === 'vat' })}
          options={[
            { value: 'vat', label: 'З ПДВ', testId: 'kp-vat' },
            { value: 'novat', label: 'Без ПДВ', testId: 'kp-novat' },
          ]}
        />
      </div>
      <label className="flex h-8 cursor-pointer items-center gap-2 text-body text-fg" title="Схема всіх стін окремою сторінкою КП">
        <Checkbox checked={calc.kpScheme} onCheckedChange={(v) => dispatch({ type: 'kp-scheme', value: v === true })} data-testid="kp-scheme" />
        Додати 3D-схему
      </label>
      <Button
        variant="secondary"
        className="ml-auto"
        onClick={() => {
          if (document.querySelector('[data-scheme="loading"]')) toast('Схема ще готується', 'Надрукуйте за кілька секунд')
          else window.print()
        }}
        data-testid="kp-print"
      >
        <Printer />
        Друк / PDF
      </Button>
    </div>
  )
}

/**
 * Друкована форма КП за зразком «опалубка пропозиція» (questions.md, А2):
 * рядок на стіну, доставка й вивіз з розрахунку (без доставки порожні),
 * завдаток на стіну окремо, а поставлений вручну — одним рядком. Лист
 * A4 794 px, як прев'ю шаблонів CRM (`documents/template/canvas`).
 */
export function KpSheet() {
  const { calc, results } = useCalc()
  const ready = results.some((r) => r.totals != null)
  const withScheme = calc.kpScheme && ready
  const scheme = useSchemeImage(withScheme)
  return (
    <>
      <div className="flex flex-col gap-6">
        <KpPage />
        {withScheme && <SchemePage {...scheme} />}
      </div>
      {/* Друкується окрема копія в кінці сторінки: діалог з прокруткою обрізав би другий аркуш. */}
      {createPortal(
        <div data-print-root="" className="hidden" aria-hidden>
          <style>{`@media print { @page { size: A4; margin: 0 } html, body { height: auto !important; overflow: visible !important; background: #fff !important } body > *:not([data-print-root]) { display: none !important } body > [data-print-root], body > [data-print-root] * { visibility: visible } body > [data-print-root] { display: block !important } [data-print-root] article { min-height: 0; margin: 0; box-shadow: none; -webkit-print-color-adjust: exact; print-color-adjust: exact } [data-print-root] article + article { break-before: page } }`}</style>
          <KpPage copy />
          {withScheme && scheme.src && <SchemePage {...scheme} copy />}
        </div>,
        document.body,
      )}
    </>
  )
}

const SHEET = 'mx-auto min-h-[1123px] w-[794px] shrink-0 bg-white px-12 py-10 font-sans text-[12px] leading-snug text-[#1c1917] shadow-sm ring-1 ring-border'

/** Друга сторінка КП: схема всіх стін і їхні розміри. */
function SchemePage({ src, failed, copy }: { src: string | null; failed: boolean; copy?: boolean }) {
  const { calc, results } = useCalc()
  const walls = calc.walls.map((_, i) => ({ i, r: results[i] })).filter((x) => x.r.totals != null)
  return (
    <article className={SHEET} data-testid={copy ? undefined : 'kp-scheme-page'} data-scheme={copy ? undefined : src ? 'ready' : failed ? 'failed' : 'loading'}>
      <h2 className="border-b-2 border-[#1c1917] pb-3 text-[16px] font-bold">Схема риштування</h2>
      <p className="mt-3 text-[12px]">
        Для: {calc.client || '—'}
        {calc.object ? `, ${calc.object}` : ''}
      </p>
      {src ? (
        <img src={src} alt="Схема риштування" className="mt-4 h-[460px] w-[698px]" />
      ) : (
        <p className="mt-4 grid h-[460px] place-items-center text-[#57534e]">{failed ? 'Схема не відкрилась: у браузері вимкнена 3D-графіка. У друк вона не потрапить.' : 'Готую схему…'}</p>
      )}
      <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1">
        {walls.map(({ i, r }) => (
          <li key={i}>
            {calc.walls.length > 1 ? `Стіна ${i + 1}: ` : 'Розмір: '}
            {r.height} × {r.length} м, {amount(r.totals!.area)} м²
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[10.5px] text-[#57534e]">Схема орієнтовна, форма елементів спрощена.</p>
    </article>
  )
}

function KpPage({ copy }: { copy?: boolean }) {
  const { calc, results } = useCalc()
  // Копія для друку без позначок для перевірок: вони мають знаходити прев'ю.
  const tid = (id: string) => (copy ? undefined : id)
  const k = vatFactor(calc.vat)
  const many = calc.walls.length > 1
  const rows = calc.walls
    .map((w, i) => ({ w, i, r: results[i] }))
    .filter((x) => x.r.totals != null && x.r.height != null && x.r.length != null)
  let rentSum = 0
  const td = 'border border-[#1c1917] px-2 py-1.5 align-top'
  return (
    <article
      data-testid={tid('kp-sheet')}
      className={SHEET}
    >
      <header className="grid grid-cols-[auto_1fr_auto] items-start gap-6 border-b-2 border-[#1c1917] pb-4">
        <div className="leading-none">
          <div className="text-[26px] font-bold tracking-[0.06em]">БУДПРОКАТ</div>
          <div className="mt-1 text-[9px] uppercase tracking-[0.18em] text-[#57534e]">Оренда · ліса · інструмент</div>
        </div>
        <div className="text-[10.5px]">
          <div className="font-semibold">ТОВ «БУДПРОКАТ-УКРАЇНА»</div>
          <div>Код: 41668417</div>
          <div>04073, м. Київ, вул. Куренівська, 18</div>
        </div>
        <dl className="grid grid-cols-[auto_auto] gap-x-3 text-[10.5px]">
          <dt className="font-semibold">Київ</dt>
          <dd>(067) 502-10-00</dd>
          <dt className="font-semibold">Харків</dt>
          <dd>(067) 572-37-87</dd>
          <dt className="font-semibold">Дніпро</dt>
          <dd>(050) 301-55-00</dd>
        </dl>
      </header>

      <div className="mt-8 flex items-baseline justify-between">
        <h1 className="text-[16px] font-bold">Комерційна пропозиція</h1>
        <span className="text-[11px]">
          {calc.savedId ? `№ ${calc.savedId} ` : ''}від {dateUa(TODAY)}
        </span>
      </div>
      <p className="mt-1 text-[12px]">
        Для: {calc.client || '—'}
        {calc.object ? `, ${calc.object}` : ''}
      </p>
      <p className="mt-4">Надаємо вам нашу комерційну пропозицію на оренду рамних лісів.</p>

      <table className="mt-4 w-full border-collapse text-[11.5px]">
        <thead>
          <tr className="bg-[#f5f5f4] text-left">
            <th className={cn(td, 'w-[44%] font-semibold')}>Вид послуги</th>
            <th className={cn(td, 'text-right font-semibold')}>Площа, м²</th>
            <th className={cn(td, 'text-right font-semibold')}>Термін, діб</th>
            <th className={cn(td, 'text-right font-semibold')}>Ціна за добу</th>
            <th className={cn(td, 'text-right font-semibold')} data-testid={tid('kp-cost-head')}>
              Вартість, {calc.vat ? 'з ПДВ' : 'без ПДВ'}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ w, i, r }) => {
            // Ціна за добу — цілими гривнями, вартість = ціна × термін: числа в КП сходяться.
            const day = Math.round((rentForTerm(r.totals!.purchase, calc.prices.paybackMonths, calc.termDays) / calc.termDays) * k)
            const cost = day * calc.termDays
            rentSum += cost
            return (
              <tr key={w.id} data-testid={tid('kp-row')}>
                <td className={td}>
                  Оренда лісів рамних{many ? `, стіна ${i + 1}` : ''} — {r.height} × {r.length} м
                  {w.params.kind === 'nojacks' ? ', без домкратів' : ''}
                </td>
                <td className={cn(td, 'text-right tabular-nums')}>{amount(r.totals!.area)}</td>
                <td className={cn(td, 'text-right tabular-nums')}>{calc.termDays}</td>
                <td className={cn(td, 'text-right tabular-nums')}>{money(day)}</td>
                <td className={cn(td, 'text-right tabular-nums')}>{money(cost)}</td>
              </tr>
            )
          })}
          {(
            [
              ['Доставка', calc.delivery.out],
              ['Вивіз', calc.delivery.back],
            ] as const
          ).map(([name, leg]) => {
            const cost = calc.delivery.on ? legCost(leg) : 0
            return (
              <tr key={name} data-testid={tid('kp-delivery')}>
                <td className={td}>
                  {name}
                  {cost > 0 && calc.delivery.address && <div className="text-[10px] text-[#57534e]">{calc.delivery.address}</div>}
                </td>
                <td className={cn(td, 'text-right tabular-nums')} colSpan={3}>
                  {cost > 0 && `${leg.trips} × ${money(leg.price ?? 0)}`}
                </td>
                <td className={cn(td, 'text-right tabular-nums')}>{cost > 0 && money(cost)}</td>
              </tr>
            )
          })}
          <tr className="font-semibold">
            <td className={td} colSpan={4}>
              Разом оренда
            </td>
            <td className={cn(td, 'text-right tabular-nums')} data-testid={tid('kp-rent-total')}>
              {money(rentSum)}
            </td>
          </tr>
          {(calc.deposit != null ? rows.slice(0, 1) : rows).map(({ w, i, r }) => (
            <tr key={`dep-${w.id}`}>
              <td className={td}>
                Завдаток{many && calc.deposit == null ? ` (стіна ${i + 1})` : ''}
                <div className="text-[10px] text-[#57534e]">Повертається при поверненні риштування</div>
              </td>
              <td className={td} colSpan={3} />
              <td className={cn(td, 'text-right tabular-nums')} data-testid={tid('kp-deposit')}>
                {money(calc.deposit ?? r.totals!.deposit)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[10.5px] text-[#57534e]">
        {calc.vat ? 'Ціни оренди вказано з ПДВ 20 %.' : 'Ціни оренди вказано без ПДВ.'} Завдаток ПДВ не обкладається.
      </p>

      <footer className="mt-16 flex items-end justify-between text-[11.5px]">
        <div>
          <div>З повагою</div>
          <div className="mt-1 text-[10.5px] text-[#57534e]">Менеджер з оренди риштування</div>
          <div className="text-[10.5px] text-[#57534e]">Тел. (067) 000-00-00 · info@budprocat.com</div>
        </div>
        <div className="font-semibold">{calc.manager}</div>
      </footer>
    </article>
  )
}

export function KpDialog() {
  const { kpOpen, setKpOpen } = useCalc()
  return (
    <Dialog open={kpOpen} onOpenChange={setKpOpen}>
      <DialogContent className="flex h-[calc(100vh-2rem)] max-h-none flex-col gap-0 p-0 sm:max-w-[880px]" data-testid="kp-dialog">
        <div className="shrink-0 border-b border-border px-5 py-3 pr-12">
          <DialogTitle>Комерційна пропозиція</DialogTitle>
          <DialogDescription className="sr-only">Прев’ю друкованої форми КП</DialogDescription>
          <KpControls className="mt-3" />
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-muted p-6">
          <KpSheet />
        </div>
      </DialogContent>
    </Dialog>
  )
}
