/**
 * Контрагенти-заглушки для пікера клієнта. Імена, телефони, ЄДРПОУ й ІПН
 * вигадані (репозиторій публічний). Форма — як `Counterparty` у CRM:
 * вид (ЮО / ФО / тимчасовий), статус довіри, баланс із сальдо 1С.
 */
export type CounterpartyKind = 'UL' | 'FL' | 'TEMPORARY'
export type Trust = 'neutral' | 'vip' | 'reliable' | 'unreliable' | 'blacklist' | 'probation'

export interface Counterparty {
  id: string
  kind: CounterpartyKind
  /** ЮО — назва; ФО — ПІБ. */
  name: string
  phone: string | null
  edrpou?: string
  inn?: string
  trust: Trust
  /** Сальдо взаєморозрахунків, грн: мінус — борг клієнта. */
  balance: number
  /** Застава по активних орендах, грн. */
  activeDeposit: number
  activeRents: number
}

export const TRUST_LABEL: Record<Trust, string> = {
  neutral: 'Нейтральний',
  vip: 'VIP',
  reliable: 'Благонадійний',
  unreliable: 'Неблагонадійний',
  blacklist: 'Чорний список',
  probation: 'Випробувальний термін',
}

export const TRUST_VARIANT: Record<Trust, 'default' | 'success' | 'accent' | 'warning' | 'danger'> = {
  neutral: 'default',
  vip: 'accent',
  reliable: 'success',
  unreliable: 'warning',
  blacklist: 'danger',
  probation: 'warning',
}

export const COUNTERPARTIES: Counterparty[] = [
  { id: 'cp-1', kind: 'UL', name: 'ТОВ «Схід-Буд»', phone: '+380670000011', edrpou: '00000011', trust: 'reliable', balance: 0, activeDeposit: 17100, activeRents: 1 },
  { id: 'cp-2', kind: 'FL', name: 'Савчук Ігор Петрович', phone: '+380670000022', inn: '0000000022', trust: 'neutral', balance: -1250, activeDeposit: 2340, activeRents: 1 },
  { id: 'cp-3', kind: 'UL', name: 'ТОВ «Монолит-Інвест»', phone: '+380670000033', edrpou: '00000033', trust: 'vip', balance: 4800, activeDeposit: 0, activeRents: 0 },
  { id: 'cp-4', kind: 'UL', name: 'ТОВ «Дах-Сервіс»', phone: '+380670000044', edrpou: '00000044', trust: 'neutral', balance: 0, activeDeposit: 0, activeRents: 0 },
  { id: 'cp-5', kind: 'FL', name: 'Коваленко Андрій Миколайович', phone: '+380670000055', inn: '0000000055', trust: 'unreliable', balance: -8600, activeDeposit: 0, activeRents: 0 },
  {
    id: 'cp-6',
    kind: 'UL',
    name: 'Товариство з обмеженою відповідальністю «Будівельна компанія Північний промисловий вузол»',
    phone: '+380670000066',
    edrpou: '00000066',
    trust: 'neutral',
    balance: 0,
    activeDeposit: 0,
    activeRents: 0,
  },
  { id: 'cp-7', kind: 'TEMPORARY', name: '', phone: '+380670000077', trust: 'neutral', balance: 0, activeDeposit: 0, activeRents: 0 },
]

export const cpById = (id: string | null) => COUNTERPARTIES.find((c) => c.id === id) ?? null

/** +380670000011 → +38 (067) 000-00-11 */
export function formatPhone(p: string | null) {
  if (!p) return ''
  const d = p.replace(/\D/g, '')
  if (d.length !== 12) return p
  return `+${d.slice(0, 2)} (${d.slice(2, 5)}) ${d.slice(5, 8)}-${d.slice(8, 10)}-${d.slice(10)}`
}

export const cpLabel = (c: Counterparty) => c.name || formatPhone(c.phone) || 'Без імені'
