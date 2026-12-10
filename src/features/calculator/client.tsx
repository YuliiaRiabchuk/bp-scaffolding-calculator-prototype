import { useMemo, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from 'react'
import { AlertTriangle, ArrowLeft, Building2, ChevronDown, Clock, ExternalLink, Hash, Landmark, Phone, Plus, Search, ShieldCheck, User, Wallet, type LucideProps } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ComboboxPopover } from '@/components/ui/combobox-popover'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from '@/components/ui/toast'
import { money } from '@/lib/format'
import {
  COUNTERPARTIES,
  cpLabel,
  formatPhone,
  TRUST_LABEL,
  TRUST_VARIANT,
  type Counterparty,
  type CounterpartyKind,
} from '@/mock/counterparties'
import { useCalc } from '@/state/calc-context'

/* ─── Реєстр контрагентів прототипу (з новоствореними) ─────────────── */

let list = [...COUNTERPARTIES]
const subs = new Set<() => void>()
const store = {
  subscribe: (f: () => void) => (subs.add(f), () => subs.delete(f)),
  get: () => list,
  add: (c: Counterparty) => {
    list = [c, ...list]
    subs.forEach((f) => f())
  },
}
const useCounterparties = () => useSyncExternalStore(store.subscribe, store.get)

/* ─── Вид лісів: заготовка перемикача ──────────────────────────────── */

/**
 * Пропозиція: калькулятор один на кілька видів конструкцій. У v1 рахуються
 * лише рамні ліса, решта видна, але недоступна.
 */
export function ScaffoldKindSelect() {
  return (
    <Select value="frame">
      <SelectTrigger className="h-8 w-40 shrink-0" aria-label="Вид конструкції" data-testid="scaffold-kind" title="Пропозиція: інші види — наступними етапами">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="frame">Ліса рамні</SelectItem>
        <SelectItem value="clamp" disabled>
          Ліса хомутові · згодом
        </SelectItem>
        <SelectItem value="formwork" disabled>
          Опалубка · згодом
        </SelectItem>
      </SelectContent>
    </Select>
  )
}

/* ─── Пікер контрагента (як CounterpartyCombobox у CRM) ────────────── */

function KindGlyph({ kind, className }: { kind: CounterpartyKind; className?: string }) {
  const Icon = kind === 'UL' ? Building2 : kind === 'TEMPORARY' ? Clock : User
  return <Icon className={cn('size-3.5 shrink-0 text-muted-fg', className)} aria-hidden />
}

const TONE: Record<CounterpartyKind, string> = {
  UL: 'rounded-md bg-violet-soft text-violet-fg',
  FL: 'rounded-full bg-accent-soft text-accent-fg',
  TEMPORARY: 'rounded-full bg-warning-soft text-warning-fg',
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

function RowContact({ icon: Icon, children }: { icon: ComponentType<LucideProps>; children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <Icon className="size-3 shrink-0 opacity-70" aria-hidden />
      <span className="truncate">{children}</span>
    </span>
  )
}

function ItemRow({ item, selected, onSelect }: { item: Counterparty; selected: boolean; onSelect: (c: Counterparty) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      aria-pressed={selected}
      data-testid="cp-row"
      className={cn('flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-muted', selected && 'bg-accent-soft')}
    >
      <span className={cn('grid size-7 shrink-0 place-items-center text-label font-semibold', TONE[item.kind])} aria-hidden>
        {item.kind === 'UL' ? <Building2 className="size-3.5" /> : item.name ? initials(item.name) : <Clock className="size-3.5" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-body font-medium">{cpLabel(item)}</div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-mono text-muted-fg">
          {item.phone && <RowContact icon={Phone}>{formatPhone(item.phone)}</RowContact>}
          {item.kind === 'UL' && item.edrpou && <RowContact icon={Landmark}>ЄДРПОУ {item.edrpou}</RowContact>}
          {item.kind !== 'UL' && item.inn && <RowContact icon={Hash}>ІПН {item.inn}</RowContact>}
        </div>
      </div>
      {item.trust !== 'neutral' && (
        <Badge variant={TRUST_VARIANT[item.trust]} className="shrink-0">
          {TRUST_LABEL[item.trust]}
        </Badge>
      )}
    </button>
  )
}

const digits = (s: string) => s.replace(/\D/g, '')
const looksPhone = (q: string) => /^[+0\s()\-\d]+$/.test(q.trim()) && digits(q).length >= 3

function normalizePhone(s: string) {
  const d = digits(s)
  if (d.length === 10 && d.startsWith('0')) return `+38${d}`
  if (d.length === 12 && d.startsWith('380')) return `+${d}`
  return null
}

/**
 * Форма нового контрагента всередині пікера. ФО — ПІБ і телефон обов'язкові
 * (у CRM це тимчасовий контрагент до конвертації). ЮО — назва обов'язкова;
 * у CRM юрособа заводиться повною формою на окремій сторінці.
 */
function CreateInline({ kind, seed, onBack, onCreated }: { kind: 'fl' | 'org'; seed: string; onBack: () => void; onCreated: (c: Counterparty) => void }) {
  const [name, setName] = useState(looksPhone(seed) ? '' : seed)
  const [phone, setPhone] = useState(looksPhone(seed) ? seed : '')
  const [code, setCode] = useState('')
  const [tried, setTried] = useState(false)
  const fl = kind === 'fl'
  const phoneOk = normalizePhone(phone)
  const nameErr = tried && !name.trim() ? (fl ? 'Вкажіть ПІБ' : 'Вкажіть назву юрособи') : null
  const phoneErr = tried && fl && !phoneOk ? 'Телефон у форматі 0XX XXX XX XX' : null
  const submit = () => {
    setTried(true)
    if (!name.trim() || (fl && !phoneOk)) return
    const c: Counterparty = {
      id: `cp-new-${Date.now()}`,
      kind: fl ? 'TEMPORARY' : 'UL',
      name: name.trim(),
      phone: phoneOk,
      edrpou: fl ? undefined : code || undefined,
      trust: 'neutral',
      balance: 0,
      activeDeposit: 0,
      activeRents: 0,
    }
    store.add(c)
    onCreated(c)
    toast(fl ? 'Контрагента створено' : 'Юрособу створено', fl ? 'Тимчасовий профіль: до оренди менеджер доповнить паспортні дані' : 'У CRM юрособа заводиться повною формою')
  }
  const field = (label: string, value: string, set: (v: string) => void, err: string | null, testId: string, props: Partial<React.ComponentProps<typeof Input>> = {}) => (
    <label className="flex flex-col gap-1">
      <span className="text-label font-medium text-fg-2">{label}</span>
      <Input value={value} onChange={(e) => set(e.target.value)} aria-invalid={err ? true : undefined} data-testid={testId} {...props} />
      {err && <span className="text-label text-danger-fg">{err}</span>}
    </label>
  )
  return (
    <form
      className="flex flex-col gap-3 p-3"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="small" onClick={onBack} aria-label="Назад до пошуку">
          <ArrowLeft />
        </Button>
        <span className="text-body font-semibold text-fg">{fl ? 'Нова фізособа' : 'Нова юрособа'}</span>
      </div>
      {fl ? (
        <>
          {field('ПІБ', name, setName, nameErr, 'cp-new-name', { autoFocus: !name })}
          {field('Телефон', phone, setPhone, phoneErr, 'cp-new-phone', { inputMode: 'tel', placeholder: '067 000 00 00', autoFocus: !!name })}
        </>
      ) : (
        <>
          {field('Назва', name, setName, nameErr, 'cp-new-name', { autoFocus: true, placeholder: 'ТОВ «…»' })}
          {field('ЄДРПОУ', code, (v) => setCode(digits(v).slice(0, 8)), null, 'cp-new-edrpou', { inputMode: 'numeric' })}
          {field('Телефон', phone, setPhone, null, 'cp-new-phone', { inputMode: 'tel', placeholder: '067 000 00 00' })}
        </>
      )}
      <Button type="submit" data-testid="cp-create">
        Створити
      </Button>
    </form>
  )
}

export function ClientPicker({ className }: { className?: string }) {
  const { calc, dispatch } = useCalc()
  const all = useCounterparties()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState<'fl' | 'org' | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const selected = all.find((c) => c.id === calc.counterpartyId) ?? null
  const found = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return all.slice(0, 20)
    const d = digits(s)
    return all.filter((c) => `${c.name} ${c.edrpou ?? ''} ${c.inn ?? ''}`.toLowerCase().includes(s) || (d.length >= 3 && digits(c.phone ?? '').includes(d)))
  }, [all, q])
  const pick = (c: Counterparty) => {
    dispatch({ type: 'client', counterpartyId: c.id, name: cpLabel(c) })
    setOpen(false)
    setQ('')
    setCreating(null)
  }
  const query = q.trim()
  return (
    <ComboboxPopover
      open={open}
      onOpenChange={(v) => {
        setOpen(v)
        if (!v) {
          setQ('')
          setCreating(null)
        }
      }}
      initialFocusRef={searchRef}
      dismissOnInteractOutside={!creating}
      contentClassName="max-w-[calc(100vw-24px)]"
      minWidth="22rem"
      collisionPadding={12}
      trigger={
        <button
          type="button"
          data-testid="client"
          title={selected ? cpLabel(selected) : undefined}
          className={cn(
            'flex h-8 w-full items-center gap-2 rounded-md border px-2.5 text-left text-body transition-[border-color,background-color] duration-150 ease-out',
            open ? 'border-border-focus bg-muted' : 'border-border-strong bg-card hover:border-border-hover',
            className,
          )}
        >
          {selected ? <KindGlyph kind={selected.kind} /> : <Search className="size-3.5 shrink-0 text-subtle" />}
          {selected ? <span className="mr-auto truncate font-medium">{cpLabel(selected)}</span> : <span className="mr-auto truncate text-muted-fg">Пошук або новий контрагент</span>}
          <ChevronDown className="size-3.5 shrink-0 text-muted-fg" />
        </button>
      }
    >
      {creating ? (
        <CreateInline kind={creating} seed={query} onBack={() => setCreating(null)} onCreated={pick} />
      ) : (
        <div className="flex max-h-[26rem] flex-col">
          <div className="shrink-0 border-b border-border p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-fg" aria-hidden />
              <Input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="ПІБ, назва, телефон, ЄДРПОУ" className="pl-8" data-testid="cp-search" />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto py-1">
            {!query && <div className="px-3 pb-1 pt-1.5 text-mono font-semibold uppercase tracking-wide text-muted-fg">Усі контрагенти</div>}
            {found.length === 0 && <div className="px-3 py-4 text-center text-body text-muted-fg">За «{query}» нікого не знайдено</div>}
            {found.map((c) => (
              <ItemRow key={c.id} item={c} selected={c.id === calc.counterpartyId} onSelect={pick} />
            ))}
          </div>
          <div className="shrink-0 border-t border-border bg-muted px-2 py-2">
            {query ? (
              <div className="flex items-center gap-1.5">
                <Button type="button" size="small" className="min-w-0 flex-1 justify-start" onClick={() => setCreating('fl')} data-testid="cp-create-fl">
                  <span className="flex min-w-0 items-center gap-2">
                    <Plus className="size-3.5 shrink-0" aria-hidden />
                    <span className="min-w-0 truncate">
                      Створити «<span className="font-semibold">{query}</span>»
                    </span>
                  </span>
                </Button>
                <Button type="button" size="small" variant="secondary" title="Створити юрособу" onClick={() => setCreating('org')} data-testid="cp-create-org">
                  <Building2 className="size-3" />
                  ЮО
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-end">
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" size="small" data-testid="cp-create-menu">
                      <Plus className="size-3" />
                      Створити
                      <ChevronDown className="size-3 opacity-70" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" side="top" className="min-w-[220px]">
                    <DropdownMenuItem onSelect={() => setCreating('fl')}>
                      <User className="text-accent-fg" />
                      Створити ФО
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setCreating('org')}>
                      <Building2 className="text-violet-fg" />
                      Створити ЮО
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </div>
        </div>
      )}
    </ComboboxPopover>
  )
}

/* ─── Картка контрагента (як RentCounterpartyCard у CRM) ───────────── */

function Line({ icon: Icon, children, testId }: { icon: ComponentType<LucideProps>; children: ReactNode; testId?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-1 text-body text-muted-fg" data-testid={testId}>
      <Icon className="size-3 shrink-0" aria-hidden />
      {children}
    </div>
  )
}

/**
 * Блок «Контрагент»: пікер, об'єкт і дані вибраного клієнта — телефон,
 * реквізит, статус, баланс і застава по активних орендах. `inline` — рядком
 * для варіанта A без бічної колонки.
 */
export function ClientCard({ inline = false, className }: { inline?: boolean; className?: string }) {
  const { calc, dispatch } = useCalc()
  const all = useCounterparties()
  const c = all.find((x) => x.id === calc.counterpartyId) ?? null
  const object = (
    <Input
      aria-label="Об'єкт"
      placeholder="Об'єкт: адреса, корпус"
      title="Пропозиція: об'єкт клієнта для пошуку й КП"
      value={calc.object}
      onChange={(e) => dispatch({ type: 'object', value: e.target.value })}
      className={inline ? 'h-8 w-56 shrink-0' : 'h-8'}
      data-testid="object"
    />
  )
  const facts = c && (
    <>
      {c.phone ? (
        <Line icon={Phone}>
          <span className="tabular-nums text-fg-2">{formatPhone(c.phone)}</span>
        </Line>
      ) : (
        <Line icon={AlertTriangle}>
          <span className="text-warning-fg">Немає телефону</span>
        </Line>
      )}
      {!inline && c.kind === 'UL' && c.edrpou && <Line icon={Landmark}>ЄДРПОУ {c.edrpou}</Line>}
      {!inline && c.kind !== 'UL' && c.inn && <Line icon={Hash}>ІПН {c.inn}</Line>}
      <Line icon={Wallet} testId="cp-balance">
        {!inline && 'Баланс контрагента:'}
        <span className={cn('font-medium tabular-nums', c.balance < 0 ? 'text-danger-fg' : 'text-fg')}>
          {c.balance < 0 ? `борг ${money(-c.balance)}` : money(c.balance)}
        </span>
      </Line>
      {!inline && c.activeRents > 0 && (
        <Line icon={ShieldCheck}>
          Застава по активних орендах:
          <span className="font-medium tabular-nums text-fg">{money(c.activeDeposit)}</span>
        </Line>
      )}
    </>
  )
  const head = c && (
    <div className="flex min-w-0 items-center gap-2">
      <a
        href="#"
        onClick={(e) => {
          e.preventDefault()
          toast('Профіль контрагента', 'У CRM відкриється картка контрагента')
        }}
        className="inline-flex min-w-0 items-center gap-1 text-body font-medium text-fg hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg/15"
        data-testid="cp-profile"
      >
        <span className="truncate">Профіль</span>
        <ExternalLink className="size-3 shrink-0 opacity-60" aria-hidden />
      </a>
      {c.trust !== 'neutral' && <Badge variant={TRUST_VARIANT[c.trust]}>{TRUST_LABEL[c.trust]}</Badge>}
      {c.kind === 'TEMPORARY' && <Badge variant="warning">Тимчасовий</Badge>}
    </div>
  )

  if (inline)
    return (
      <div className={cn('flex min-w-0 items-center gap-3', className)} data-testid="client-card">
        <ClientPicker className="w-72 shrink-0" />
        {object}
        {c && (
          <div className="flex min-w-0 items-center gap-4">
            {head}
            {facts}
          </div>
        )}
      </div>
    )

  return (
    <section className={cn('flex flex-col gap-2', className)} data-testid="client-card">
      <h2 className="text-mono font-semibold uppercase tracking-[0.04em] text-muted-fg">Контрагент</h2>
      <ClientPicker />
      {object}
      {c && (
        <div className="flex flex-col gap-1 pt-1">
          {head}
          {facts}
        </div>
      )}
      {!c && <p className="text-label text-muted-fg">ЮО — за назвою, ФО — ПІБ і телефон. Новий контрагент створюється тут же.</p>}
    </section>
  )
}
