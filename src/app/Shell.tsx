import type { ReactNode } from 'react'
import {
  BookOpen,
  Boxes,
  Calculator,
  CalendarClock,
  CheckSquare,
  FileText,
  Home,
  Landmark,
  ListChecks,
  Package,
  Phone,
  Settings,
  Tag,
  Users,
  Wallet,
  Warehouse,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLab } from '@/lab/lab-state'
import { ROLE_LABEL } from '@/lab/variants'

/**
 * Оболонка CRM за `budprokat-crm/apps/crm/src/components/layout/{AppLayout,Sidebar}.tsx`
 * (порт з bp-2297-messengers-prototype): сайдбар `w-52` на тлі shell, робоча
 * область — біла картка `rounded-xl`. Живий пункт один — «Калькулятор»
 * (пропозиція: група «Склади», поруч із «Каталогом»); решта стоїть для
 * впізнаваності й нікуди не веде.
 */

interface NavItem {
  label: string
  icon: typeof Home
  active?: boolean
  proposal?: boolean
}

const ME = { manager: 'Олена Коваль', director: 'Петро Мельник' } as const

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen w-full gap-1 overflow-hidden bg-shell p-1">
      <Sidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1">
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border-strong bg-card">
          <main id="main-content" className="relative min-h-0 flex-1 overflow-hidden">
            {children}
          </main>
        </div>
        {/* Панелі знизу (каталог комплектуючих) — окремою карткою під робочою областю, як у CRM. */}
        <div id="drawer-slot" className="shrink-0 empty:hidden" />
      </div>
    </div>
  )
}

function initials(name: string) {
  const parts = name.split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?'
}

function Sidebar() {
  const { role } = useLab()
  const me = ME[role]

  const groups: { label?: string; items: NavItem[] }[] = [
    {
      items: [
        { label: 'Головна', icon: Home },
        { label: 'Мої задачі', icon: ListChecks },
        { label: 'Задачі', icon: CheckSquare },
        { label: 'Дзвінки', icon: Phone },
      ],
    },
    {
      label: 'Замовлення',
      items: [
        { label: 'Оренди', icon: Package },
        { label: 'Банк', icon: Landmark },
        { label: 'Каса', icon: Wallet },
        { label: 'Резерви', icon: CalendarClock },
      ],
    },
    {
      label: 'Контрагенти',
      items: [
        { label: 'Контрагенти', icon: Users },
        { label: 'Інтереси', icon: Tag },
      ],
    },
    { label: 'Документи', items: [{ label: 'Документи', icon: FileText }] },
    {
      label: 'Склади',
      items: [
        { label: 'Каталог', icon: BookOpen },
        { label: 'Калькулятор', icon: Calculator, active: true, proposal: true },
        { label: 'Склади', icon: Warehouse },
        { label: 'Рухи', icon: Boxes },
      ],
    },
    { label: 'Налаштування', items: [{ label: 'Налаштування', icon: Settings }] },
  ]

  return (
    <aside className="flex w-52 shrink-0 flex-col gap-0.5 overflow-hidden bg-shell p-1.5">
      <div className="flex items-center gap-2.5 pb-3.5 pt-1.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-fg text-[13px] font-bold text-primary-fg" aria-hidden>
          Б
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-body font-semibold tracking-tight">Будпрокат</span>
          <span className="truncate text-mono uppercase tracking-wider text-muted-fg">CRM</span>
        </div>
      </div>
      <nav className="-mr-1.5 min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-1 pr-1.5" aria-label="Розділи">
        {groups.map((g, i) => (
          <div key={g.label ?? i} className={cn('flex flex-col gap-0.5', i > 0 && 'mt-6')}>
            {g.label && <div className="mb-0.5 px-2.5 text-mono font-medium text-muted-fg">{g.label}</div>}
            {g.items.map((it) => {
              const Icon = it.icon
              return (
                <button
                  key={it.label + (g.label ?? '')}
                  type="button"
                  aria-current={it.active ? 'page' : undefined}
                  title={it.proposal ? 'Пропозиція: новий пункт меню' : undefined}
                  data-nav={it.label}
                  className={cn(
                    'flex h-[30px] items-center gap-2.5 overflow-hidden rounded-md px-2.5 text-left text-body font-medium transition-colors',
                    it.active ? 'bg-fg text-primary-fg' : 'cursor-default text-fg-2 hover:bg-shell-hover hover:text-fg',
                  )}
                >
                  <Icon className="size-3.5 shrink-0 opacity-90" />
                  <span className="min-w-0 truncate">{it.label}</span>
                </button>
              )
            })}
          </div>
        ))}
      </nav>
      <div className="shrink-0 border-t border-border-strong pt-3">
        <div className="flex items-center gap-2.5 px-2">
          <span aria-hidden className="inline-grid size-7 shrink-0 place-items-center rounded-full bg-muted text-mono font-semibold text-fg-2">
            {initials(me)}
          </span>
          <span className="flex min-w-0 flex-col text-left">
            <span className="truncate text-body font-medium">{me}</span>
            <span className="truncate text-mono text-muted-fg">{ROLE_LABEL[role]}</span>
          </span>
        </div>
      </div>
    </aside>
  )
}
