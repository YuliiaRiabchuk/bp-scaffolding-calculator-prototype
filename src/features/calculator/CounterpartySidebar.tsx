import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowLeft, ArrowUp, Ban, Building2, Check, ChevronDown, CircleDot, Clock, Copy, MessageCircle, Package, Phone, ShieldAlert, ShieldCheck, ShieldQuestion, Star, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { toast } from '@/components/ui/toast'
import { money } from '@/lib/format'
import { cpLabel, formatPhone, TRUST_LABEL, type Counterparty, type Trust } from '@/mock/counterparties'
import { detailsOf, type ChatMessage, type Comment } from '@/mock/counterparty-details'
import { useCalc } from '@/state/calc-context'
import { ClientPicker, initials, setTrust, TONE, useCounterparties } from './client'

/**
 * Бічна панель контрагента окремими картками, як рейл сторінки оренди в CRM:
 * `RentCounterpartyCard` з діями, далі фінанси, контакти, реквізити, коментарі.
 * Назва стоїть один раз, у картці; вибір іншого клієнта — «Змінити» в шапці.
 */
export function CounterpartySidebar() {
  const { calc } = useCalc()
  const c = useCounterparties().find((x) => x.id === calc.counterpartyId) ?? null
  const [chatFor, setChatFor] = useState<string | null>(null)
  // Дописане в панелі тримаємо по контрагенту: перемкнули клієнта й назад — лишилось.
  const [comments, setComments] = useState<Record<string, Comment[]>>({})
  const [chats, setChats] = useState<Record<string, ChatMessage[]>>({})

  if (c && chatFor === c.id)
    return (
      <Shell>
        <Chat
          c={c}
          messages={[...detailsOf(c.id).chat, ...(chats[c.id] ?? [])]}
          onBack={() => setChatFor(null)}
          onSend={(body) => setChats((s) => ({ ...s, [c.id]: [...(s[c.id] ?? []), { id: `m-${Date.now()}`, from: 'us', at: 'щойно', body }] }))}
        />
      </Shell>
    )

  return (
    <Shell>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-canvas p-3">
        <section className="rounded-lg border border-border bg-card" data-testid="client-card">
          <header className="flex min-h-9 items-center gap-2 px-3 pb-1.5 pt-2">
            <h2 className="text-mono font-semibold uppercase tracking-[0.04em] text-muted-fg">Контрагент</h2>
            {c && <ClientPicker change className="ml-auto" />}
          </header>
          <div className="flex flex-col gap-2.5 px-3 pb-3">
            {c ? (
              <ClientBody c={c} onWrite={() => setChatFor(c.id)} />
            ) : (
              <>
                <ClientPicker />
                <p className="text-body text-muted-fg">Виберіть контрагента або створіть нового.</p>
              </>
            )}
          </div>
        </section>
        {c && (
          <>
            <Finance c={c} />
            <Contacts c={c} />
            <Requisites c={c} />
            <Comments
              key={c.id}
              items={[...detailsOf(c.id).comments, ...(comments[c.id] ?? [])]}
              onAdd={(body) => setComments((s) => ({ ...s, [c.id]: [...(s[c.id] ?? []), { id: `c-${Date.now()}`, author: 'Олена Коваль', at: 'щойно', body }] }))}
            />
          </>
        )}
      </div>
    </Shell>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <aside className="flex min-h-0 min-w-0 flex-1 flex-col border-l border-border" aria-label="Контрагент" data-testid="cp-sidebar">
      {children}
    </aside>
  )
}

/* ─── Телефон і дії ───────────────────────────────────────────────── */

const call = (who: string) => toast(`Телефонуємо: ${who}`, 'У CRM дзвінок іде через Ringostat')

function copy(value: string, done: string) {
  navigator.clipboard.writeText(value).then(
    () => toast(done),
    () => toast('Не вдалося скопіювати'),
  )
}

/** Іконки й кольори статусів — з `counterpartyStatusIcon` / `counterpartyStatusCls` у CRM. */
const TRUST_ICON: Record<Trust, [LucideIcon, string]> = {
  neutral: [CircleDot, 'text-muted-fg'],
  vip: [Star, 'text-success-fg'],
  reliable: [ShieldCheck, 'text-success-fg'],
  unreliable: [ShieldAlert, 'text-danger-fg'],
  blacklist: [Ban, 'text-danger-fg'],
  probation: [ShieldQuestion, 'text-warning-fg'],
}

function TrustGlyph({ trust }: { trust: Trust }) {
  const [Icon, tone] = TRUST_ICON[trust]
  return <Icon className={cn('size-3.5 shrink-0', tone)} aria-hidden />
}

/** Як `CounterpartyStatusPicker` у CRM. */
function StatusPicker({ c }: { c: Counterparty }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Статус: ${TRUST_LABEL[c.trust]}`}
          data-testid="cp-status"
          className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-body transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg/15"
        >
          <TrustGlyph trust={c.trust} />
          <span className="min-w-0 truncate text-fg">{TRUST_LABEL[c.trust]}</span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-fg" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[200px]">
        {(Object.keys(TRUST_LABEL) as Trust[]).map((x) => (
          <DropdownMenuItem key={x} onSelect={() => setTrust(c.id, x)}>
            <TrustGlyph trust={x} />
            {TRUST_LABEL[x]}
            {x === c.trust && <Check className="ml-auto" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ClientBody({ c, onWrite }: { c: Counterparty; onWrite: () => void }) {
  return (
    <>
      <div className="flex items-start gap-2.5">
        <span className={cn('grid size-9 shrink-0 place-items-center text-body font-semibold', TONE[c.kind])} aria-hidden>
          {c.kind === 'UL' ? <Building2 className="size-4" /> : c.kind === 'TEMPORARY' ? <Clock className="size-4" /> : initials(c.name)}
        </span>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => toast('Картка контрагента', 'У CRM відкриється профіль')}
            title="Відкрити картку контрагента"
            data-testid="cp-profile"
            className="block max-w-full break-words rounded-sm text-left text-body font-semibold text-fg hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg/15"
          >
            {c.name || 'Без імені'}
          </button>
          <div className="mt-1 flex flex-col items-start gap-0.5 text-body tabular-nums text-muted-fg">
            {c.phone ? (
              <button type="button" onClick={() => copy(c.phone!, 'Телефон скопійовано')} aria-label="Скопіювати телефон" className="flex items-center gap-1 whitespace-nowrap hover:text-fg">
                {formatPhone(c.phone)}
                <Copy className="size-3 shrink-0" aria-hidden />
              </button>
            ) : (
              <span className="text-warning-fg">Немає телефону</span>
            )}
            {c.kind === 'UL' ? c.edrpou && <span>ЄДРПОУ {c.edrpou}</span> : c.inn && <span>ІПН {c.inn}</span>}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusPicker c={c} />
        {c.kind === 'TEMPORARY' && <Badge variant="warning">Тимчасовий</Badge>}
      </div>
      <div className="flex gap-1">
        <Button variant="secondary" className="flex-auto gap-1 px-1.5" disabled={!c.phone} onClick={() => call(cpLabel(c))} data-testid="cp-call">
          <Phone />
          Зателефонувати
        </Button>
        <Button variant="secondary" className="flex-auto gap-1 px-1.5" disabled={!c.phone} onClick={onWrite} data-testid="cp-write">
          <MessageCircle />
          Написати
        </Button>
      </div>
      {/* Пропозиція: оренда відкривається з клієнтом, об'єктом і сумами розрахунку. */}
      <Button className="-mt-1.5 w-full" onClick={() => toast('Конвертувати в оренду', 'У CRM відкриється нова оренда з даними розрахунку')} data-testid="cp-convert">
        <Package />
        Конвертувати в оренду
      </Button>
    </>
  )
}

/* ─── Секції (як CollapsibleCard у рейлі оренди CRM) ──────────────────────────────── */

function Section({ label, count, children }: { label: string; count?: number; children: ReactNode }) {
  const [open, setOpen] = useState(true)
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex w-full items-center gap-2 px-3 pt-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-fg/15',
          open ? 'pb-1.5' : 'pb-2.5',
        )}
      >
        <h2 className="text-mono font-semibold uppercase tracking-[0.04em] text-muted-fg">{label}</h2>
        {count != null && count > 0 && <span className="text-mono tabular-nums text-muted-fg">{count}</span>}
        <ChevronDown className={cn('ml-auto size-3.5 text-subtle transition-transform duration-200 motion-reduce:transition-none', !open && '-rotate-90')} aria-hidden />
      </button>
      {open && <div className="px-3 pb-3">{children}</div>}
    </section>
  )
}

function Field({ label, children, testId }: { label: string; children: ReactNode; testId?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-body">
      <dt className="shrink-0 text-muted-fg">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-fg" data-testid={testId}>
        {children}
      </dd>
    </div>
  )
}

function Finance({ c }: { c: Counterparty }) {
  return (
    <Section label="Фінанси">
      <dl className="flex flex-col gap-1.5">
        <Field label="Баланс" testId="cp-balance">
          <span className={cn('tabular-nums', c.balance < 0 && 'text-danger-fg')}>{c.balance < 0 ? `борг ${money(-c.balance)}` : money(c.balance)}</span>
        </Field>
        <Field label="Застави">
          <span className="tabular-nums">{money(c.activeDeposit)}</span>
        </Field>
        <Field label="Активних оренд">
          <span className="tabular-nums">{c.activeRents}</span>
        </Field>
      </dl>
    </Section>
  )
}

function Contacts({ c }: { c: Counterparty }) {
  const { contacts } = detailsOf(c.id)
  return (
    <Section label="Контактні особи" count={contacts.length}>
      {contacts.length === 0 ? (
        <p className="text-label text-muted-fg">Контактних осіб поки немає.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {contacts.map((p) => (
            <li key={p.phone} className="flex items-center gap-2 text-body" data-testid="contact-person">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-medium text-fg">{p.name}</span>
                  {p.main && <Badge variant="outline">Основний</Badge>}
                </div>
                <div className="truncate text-label text-muted-fg">{p.position}</div>
                <div className="tabular-nums text-fg-2">{formatPhone(p.phone)}</div>
              </div>
              <Button variant="ghost" size="icon" aria-label={`Зателефонувати: ${p.name}`} title="Зателефонувати" onClick={() => call(p.name)}>
                <Phone />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

function Requisites({ c }: { c: Counterparty }) {
  const d = detailsOf(c.id)
  const rows: [string, string | undefined][] = [
    ['Директор', d.director],
    ['Вид діяльності', d.activity],
    ['Адреса', d.address],
    ['Email', d.email],
  ]
  const filled = rows.filter(([, v]) => v)
  return (
    <Section label="Реквізити">
      {filled.length === 0 ? (
        <p className="text-label text-muted-fg">Реквізити не заповнено.</p>
      ) : (
        <dl className="flex flex-col gap-1.5">
          {filled.map(([label, v]) => (
            <Field key={label} label={label}>
              {v}
            </Field>
          ))}
        </dl>
      )}
    </Section>
  )
}

/* ─── Коментарі ────────────────────────────────────────────────────── */

function Comments({ items, onAdd }: { items: Comment[]; onAdd: (body: string) => void }) {
  return (
    <Section label="Коментарі" count={items.length}>
      {items.length === 0 && <p className="text-label text-muted-fg">Поки немає коментарів.</p>}
      <ol className="flex flex-col gap-2">
        {items.map((x) => (
          <li key={x.id} className="rounded-xl rounded-bl-sm bg-muted/70 px-3 py-1.5" data-testid="comment">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-body font-semibold text-fg">{x.author}</span>
              <span className="shrink-0 text-label tabular-nums text-muted-fg">{x.at}</span>
            </div>
            <p className="whitespace-pre-wrap break-words text-body text-fg">{x.body}</p>
          </li>
        ))}
      </ol>
      <Composer placeholder="Написати коментар…" onSubmit={onAdd} testId="comment" className="mt-2.5" />
    </Section>
  )
}

/** Поле з круглою кнопкою, як у коментарях CRM. Ctrl+Enter надсилає. */
function Composer({ placeholder, onSubmit, testId, className, autoFocus }: { placeholder: string; onSubmit: (body: string) => void; testId: string; className?: string; autoFocus?: boolean }) {
  const [draft, setDraft] = useState('')
  const text = draft.trim()
  const submit = () => {
    if (!text) return
    onSubmit(text)
    setDraft('')
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      submit()
    }
  }
  return (
    <div className={cn('flex items-end gap-1.5 rounded-md border border-border bg-card py-1.5 pl-1 pr-1.5 focus-within:border-border-strong', className)}>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={placeholder}
        autoFocus={autoFocus}
        rows={1}
        data-testid={`${testId}-input`}
        className="field-sizing-content max-h-40 min-w-0 flex-1 resize-none border-0 bg-transparent px-1.5 py-1 text-body outline-none placeholder:text-muted-fg"
      />
      <button
        type="button"
        onClick={submit}
        disabled={!text}
        aria-label="Надіслати"
        title="Надіслати (Ctrl+Enter)"
        data-testid={`${testId}-send`}
        className="grid size-7 shrink-0 place-items-center rounded-full bg-fg text-primary-fg transition-colors hover:bg-fg-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg focus-visible:ring-offset-1 disabled:opacity-50"
      >
        <ArrowUp className="size-3.5" aria-hidden />
      </button>
    </div>
  )
}

/* ─── Переписка ────────────────────────────────────────────────────── */

/** У CRM діалог відкривається окремою панеллю; тут — у тій самій колонці. */
function Chat({ c, messages, onBack, onSend }: { c: Counterparty; messages: ChatMessage[]; onBack: () => void; onSend: (body: string) => void }) {
  const end = useRef<HTMLDivElement>(null)
  // Тіло в дужках: у нових Chrome scrollIntoView повертає Promise, і React прийняв би його за cleanup.
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])
  return (
    <>
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border bg-card px-2">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Назад до контрагента" data-testid="chat-back">
          <ArrowLeft />
        </Button>
        <span className="min-w-0 flex-1 truncate text-body font-medium text-fg">{cpLabel(c)}</span>
        <Badge variant="outline">{detailsOf(c.id).channel}</Badge>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-canvas p-3" data-testid="chat">
        {messages.length === 0 && <p className="m-auto text-body text-muted-fg">Переписки ще не було.</p>}
        {messages.map((m) => (
          <div
            key={m.id}
            className={cn('max-w-[85%] rounded-xl px-3 py-1.5 text-body text-fg', m.from === 'us' ? 'self-end rounded-br-sm bg-accent-soft' : 'self-start rounded-bl-sm border border-border bg-card')}
          >
            <p className="whitespace-pre-wrap break-words">{m.body}</p>
            <p className="text-right text-label tabular-nums text-muted-fg">{m.at}</p>
          </div>
        ))}
        <div ref={end} />
      </div>
      <div className="shrink-0 border-t border-border bg-card p-3">
        <Composer placeholder="Написати повідомлення…" onSubmit={onSend} testId="chat" autoFocus />
      </div>
    </>
  )
}
