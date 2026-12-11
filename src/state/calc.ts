import { cpById, cpLabel } from '@/mock/counterparties'
import {
  DEPENDS_ON_ANCHORS,
  DEPENDS_ON_LEVELS,
  isExtra,
  type Catalog,
  type ElementId,
  type KitId,
  type Overrides,
  type Pick,
  type WallParams,
} from '@/domain/scaffold'
import type { SceneId } from '@/lab/scenes'
import { CATALOG } from '@/mock/catalog'
import { SAVED, type SavedCalc } from '@/mock/saved'

/**
 * Розрахунок: клієнт / об'єкт і кілька стін (questions.md, Б1 і Б4).
 * Стан чистий, без React: редьюсер і збирачі сцен.
 */
export interface Wall {
  id: string
  params: WallParams
  overrides: Overrides
}

/** Одна ходка: доставка на об'єкт або вивіз назад. `price` — грн за рейс. */
export interface DeliveryLeg {
  on: boolean
  trips: number | null
  price: number | null
}

/** Доставка на весь розрахунок, не на стіну. В оренду не входить. */
export interface Delivery {
  on: boolean
  address: string
  out: DeliveryLeg
  back: DeliveryLeg
}

export const NO_DELIVERY: Delivery = {
  on: false,
  address: '',
  out: { on: true, trips: 1, price: null },
  back: { on: true, trips: 1, price: null },
}

export const legCost = (l: DeliveryLeg) => (l.on ? (l.trips ?? 0) * (l.price ?? 0) : 0)
export const deliveryCost = (d: Delivery) => (d.on ? legCost(d.out) + legCost(d.back) : 0)

export interface Calculation {
  /** id збереженого розрахунку; null — новий, ще не збережений. */
  savedId: string | null
  /** Контрагент з реєстру CRM; null — ще не вибрано. */
  counterpartyId: string | null
  /** Назва ЮО або ПІБ ФО — знімок імені контрагента для реєстру й КП. */
  client: string
  /** Об'єкт клієнта: адреса, корпус, секція (пропозиція). */
  object: string
  walls: Wall[]
  activeWallId: string
  /** Застава, яку поставив менеджер, грн; null — розрахункова. */
  deposit: number | null
  delivery: Delivery
  /** Термін для КП, діб (пропозиція). */
  termDays: number
  vat: boolean
  manager: string
  savedAt: string | null
  /**
   * Ціни, за якими рахується розрахунок. Новий бере поточний довідник;
   * збережений — знімок на дату збереження (questions.md, А3: суми заморожені).
   */
  prices: Catalog
}

let seq = 1
const wid = () => `w${seq++}`

export function newWall(p: Partial<WallParams> = {}, overrides: Overrides = {}): Wall {
  return {
    id: wid(),
    params: {
      height: null,
      length: null,
      heightPick: null,
      lengthPick: null,
      levels: 1,
      levelsNoBoards: 0,
      anchors: true,
      kind: 'standard',
      ...p,
    },
    overrides,
  }
}

export function newCalc(prices: Catalog, walls: Wall[] = [newWall()], counterpartyId: string | null = null, object = ''): Calculation {
  const cp = cpById(counterpartyId)
  return {
    savedId: null,
    counterpartyId,
    client: cp ? cpLabel(cp) : '',
    object,
    walls,
    activeWallId: walls[0].id,
    deposit: null,
    delivery: NO_DELIVERY,
    termDays: 30,
    vat: true,
    manager: 'Олена Коваль',
    savedAt: null,
    prices,
  }
}

export function fromSaved(s: SavedCalc): Calculation {
  const walls = s.walls.map((w) => newWall(w.params, w.overrides))
  return {
    savedId: s.id,
    counterpartyId: s.counterpartyId,
    client: s.client,
    object: s.object,
    walls,
    activeWallId: walls[0].id,
    deposit: s.deposit ?? null,
    delivery: s.delivery ?? NO_DELIVERY,
    termDays: s.termDays,
    vat: s.vat,
    manager: s.manager,
    savedAt: s.savedAt,
    prices: s.prices,
  }
}

export function toSaved(c: Calculation, id: string, savedAt: string): SavedCalc {
  return {
    id,
    counterpartyId: c.counterpartyId,
    client: c.client,
    object: c.object,
    savedAt,
    manager: c.manager,
    deposit: c.deposit,
    delivery: c.delivery,
    termDays: c.termDays,
    vat: c.vat,
    walls: c.walls.map((w) => ({ params: w.params, overrides: w.overrides })),
    prices: c.prices,
  }
}

/** Чи відрізняються ціни розрахунку від поточного довідника. */
export function pricesDiffer(a: Catalog, b: Catalog): boolean {
  if (a === b) return false
  if (a.paybackMonths !== b.paybackMonths || a.saleMarkup !== b.saleMarkup || a.depositPer100 !== b.depositPer100) return true
  return Object.keys(a.items).some((k) => {
    const x = a.items[k as KitId]
    const y = b.items[k as KitId]
    return x.price !== y.price || x.weight !== y.weight
  })
}

/* ─── Сцени ────────────────────────────────────────────────────────── */

export type View = 'calc' | 'saved' | 'catalog'

export interface AppInit {
  calc: Calculation
  catalog: Catalog
  saved: SavedCalc[]
  view: View
  kpOpen: boolean
}

/** Стан сцени: з чого менеджер починає (BRIEF.md §5). */
export function buildScene(id: SceneId): AppInit {
  const base = (calc: Calculation, rest: Partial<AppInit> = {}): AppInit => ({
    calc,
    catalog: CATALOG,
    saved: SAVED,
    view: 'calc',
    kpOpen: false,
    ...rest,
  })
  const control = () => newCalc(CATALOG, [newWall({ height: 10, length: 57, levels: 2 })], 'cp-1', 'фасад корпусу 2')
  switch (id) {
    case 'blank':
      return base(newCalc(CATALOG))
    case 'control':
    case 'manual':
      return base(control())
    case 'rounding':
      return base(newCalc(CATALOG, [newWall({ height: 9, length: 38, levels: 2 })], 'cp-2', 'приватний будинок'))
    case 'nojacks':
      return base(newCalc(CATALOG, [newWall({ height: 10, length: 57, levels: 2, kind: 'nojacks' })], 'cp-1', 'фасад корпусу 2'))
    case 'levels':
      return base(newCalc(CATALOG, [newWall({ height: 8, length: 12, levels: 1, anchors: false })], 'cp-4'))
    case 'errors':
      return base(
        newCalc(
          CATALOG,
          [newWall({ height: 6, length: 12, levels: 4 }), newWall({ height: 12, length: 24, levels: 2, anchors: false })],
          'cp-3',
          'ЖК «Липки»',
        ),
      )
    case 'saved':
      return base(newCalc(CATALOG), { view: 'saved' })
    case 'kp':
      return base(
        newCalc(
          CATALOG,
          [newWall({ height: 10, length: 57, levels: 2 }), newWall({ height: 6, length: 12, levels: 1, anchors: false })],
          'cp-1',
          'фасад корпусу 2',
        ),
        { kpOpen: true },
      )
    case 'catalog':
      return base(newCalc(CATALOG), { view: 'catalog' })
    case 'edge-big': {
      const catalog = {
        ...CATALOG,
        items: {
          ...CATALOG.items,
          anchor: { ...CATALOG.items.anchor, name: 'Кріплення до стіни / захвати анкерні з дюбелем 12 × 120 мм, оцинковані (комплект на одну точку)' },
        },
      }
      return base(
        newCalc(catalog, [newWall({ height: 30, length: 120, levels: 3 })], 'cp-6', 'промисловий корпус 4, вул. Заводська'),
        { catalog, saved: [] },
      )
    }
  }
}

/* ─── Редьюсер ─────────────────────────────────────────────────────── */

export type Action =
  | { type: 'load'; calc: Calculation }
  | { type: 'client'; counterpartyId: string | null; name: string }
  | { type: 'object'; value: string }
  | { type: 'term'; value: number }
  /** `null` — повернути розрахункову заставу. */
  | { type: 'deposit'; value: number | null }
  | { type: 'delivery'; patch: Partial<Delivery> }
  | { type: 'vat'; value: boolean }
  | { type: 'reprice'; prices: Catalog }
  | { type: 'saved'; id: string; savedAt: string }
  | { type: 'select-wall'; id: string }
  | { type: 'add-wall' }
  | { type: 'remove-wall'; id: string }
  /**
   * Зміна параметрів стіни. `reset` скидає правки за правилом Б2:
   * `all` — розмір, округлення, з домкратами / без; `levels` — настил і опори;
   * `anchors` — кріплення.
   */
  | { type: 'params'; id: string; patch: Partial<WallParams>; reset: 'all' | 'levels' | 'anchors' | 'none' }
  | { type: 'pick'; id: string; dim: 'height' | 'length'; pick: Pick }
  /** `value: null` — повернути розрахункову кількість. */
  | { type: 'override'; id: string; element: KitId; value: number | null }
  /** Каталог: стандартний елемент повертається з розрахунковою кількістю, додатковий — з 1 шт. */
  | { type: 'kit-add'; id: string; elements: KitId[] }
  | { type: 'kit-remove'; id: string; element: KitId }
  | { type: 'kit-reset'; id: string }

function dropKeys(o: Overrides, keys: ElementId[]): Overrides {
  const next = { ...o }
  for (const k of keys) delete next[k]
  return next
}

function mapWall(s: Calculation, id: string, f: (w: Wall) => Wall): Calculation {
  return { ...s, walls: s.walls.map((w) => (w.id === id ? f(w) : w)) }
}

export function reducer(s: Calculation, a: Action): Calculation {
  switch (a.type) {
    case 'load':
      return a.calc
    case 'client':
      return { ...s, counterpartyId: a.counterpartyId, client: a.name }
    case 'object':
      return { ...s, object: a.value }
    case 'deposit':
      return { ...s, deposit: a.value }
    case 'delivery':
      return { ...s, delivery: { ...s.delivery, ...a.patch } }
    case 'term':
      return { ...s, termDays: a.value }
    case 'vat':
      return { ...s, vat: a.value }
    case 'reprice':
      return { ...s, prices: a.prices }
    case 'saved':
      return { ...s, savedId: a.id, savedAt: a.savedAt }
    case 'select-wall':
      return { ...s, activeWallId: a.id }
    case 'add-wall': {
      const w = newWall()
      return { ...s, walls: [...s.walls, w], activeWallId: w.id }
    }
    case 'remove-wall': {
      if (s.walls.length < 2) return s
      const i = s.walls.findIndex((w) => w.id === a.id)
      const walls = s.walls.filter((w) => w.id !== a.id)
      return { ...s, walls, activeWallId: s.activeWallId === a.id ? walls[Math.max(0, i - 1)].id : s.activeWallId }
    }
    case 'params':
      return mapWall(s, a.id, (w) => ({
        id: w.id,
        params: { ...w.params, ...a.patch },
        overrides:
          a.reset === 'all'
            ? {}
            : a.reset === 'levels'
              ? dropKeys(w.overrides, DEPENDS_ON_LEVELS)
              : a.reset === 'anchors'
                ? dropKeys(w.overrides, DEPENDS_ON_ANCHORS)
                : w.overrides,
      }))
    case 'pick':
      return mapWall(s, a.id, (w) => ({
        ...w,
        params: a.dim === 'height' ? { ...w.params, heightPick: a.pick } : { ...w.params, lengthPick: a.pick },
        overrides: {},
      }))
    case 'override':
      return mapWall(s, a.id, (w) => {
        const overrides = { ...w.overrides }
        if (a.value == null) delete overrides[a.element]
        else overrides[a.element] = a.value
        return { ...w, overrides }
      })
    case 'kit-add':
      return mapWall(s, a.id, (w) => {
        const overrides = { ...w.overrides }
        for (const el of a.elements) {
          if (isExtra(el)) overrides[el] = 1
          else delete overrides[el]
        }
        return { ...w, overrides }
      })
    case 'kit-remove':
      return mapWall(s, a.id, (w) => {
        const overrides = { ...w.overrides }
        if (isExtra(a.element)) delete overrides[a.element]
        else overrides[a.element] = null
        return { ...w, overrides }
      })
    case 'kit-reset':
      return mapWall(s, a.id, (w) => ({ ...w, overrides: {} }))
  }
}

export const hasOverrides = (w: Wall) => Object.keys(w.overrides).length > 0

/** Сьогодні в прототипі. */
export const TODAY = '2026-12-10'
