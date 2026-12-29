import { cpById, cpLabel } from '@/mock/counterparties'
import {
  computeWall,
  DEPENDS_ON_ANCHORS,
  DEPENDS_ON_LEVELS,
  ELEMENT_ORDER,
  inKit,
  shareTotal,
  type Catalog,
  type ElementId,
  type Overrides,
  type Pick,
  type WallParams,
} from '@/domain/scaffold'
import type { Arrange, Dir } from '@/domain/arrange3d'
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
  /** Елементи, кількість яких поставили саме в цій стіні: «Усі стіни» її не ділять. */
  own: ElementId[]
  /** Напрям на плані «Свій контур»; null — на план не поставлена. */
  dir: Dir | null
  /** Черга на плані: номер стіни в розрахунку від неї не залежить. */
  at: number
  /** Стіну створила лінія на плані: «Прибрати останню» видаляє її з розрахунку. */
  drawn?: boolean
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
  /** Як стіни стоять на 3D-схемі. На кількість і гроші не впливає. */
  arrange: Arrange
  /** «Свій контур»: ліси з іншого боку стін. */
  contourFlip: boolean
  /** Застава, яку поставив менеджер, грн; null — розрахункова. */
  deposit: number | null
  delivery: Delivery
  /** Термін для КП, діб (пропозиція). */
  termDays: number
  vat: boolean
  /** Додати 3D-схему стін окремою сторінкою в КП. */
  kpScheme: boolean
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

export function newWall(p: Partial<WallParams> = {}, overrides: Overrides = {}, own = Object.keys(overrides) as ElementId[]): Wall {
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
    own,
    dir: null,
    at: 0,
  }
}

/** Стіни на плані в порядку ланцюжка. */
export const contourChain = (walls: Wall[]) => walls.filter((w) => w.dir != null && w.params.length != null).sort((a, b) => a.at - b.at)
const nextAt = (walls: Wall[]) => Math.max(0, ...walls.filter((w) => w.dir != null).map((w) => w.at)) + 1

export function newCalc(prices: Catalog, walls: Wall[] = [newWall()], counterpartyId: string | null = null, object = ''): Calculation {
  const cp = cpById(counterpartyId)
  return {
    savedId: null,
    counterpartyId,
    client: cp ? cpLabel(cp) : '',
    object,
    walls,
    activeWallId: walls[0].id,
    arrange: 'one',
    contourFlip: false,
    deposit: null,
    delivery: NO_DELIVERY,
    termDays: 30,
    vat: true,
    kpScheme: false,
    manager: 'Олена Коваль',
    savedAt: null,
    prices,
  }
}

export function fromSaved(s: SavedCalc): Calculation {
  const walls = s.walls.map((w): Wall => ({ ...newWall(w.params, w.overrides, w.own), dir: w.dir ?? null, at: w.at ?? 0 }))
  return {
    savedId: s.id,
    counterpartyId: s.counterpartyId,
    client: s.client,
    object: s.object,
    walls,
    activeWallId: walls[0].id,
    arrange: s.arrange ?? 'one',
    contourFlip: s.contourFlip ?? false,
    deposit: s.deposit ?? null,
    delivery: s.delivery ?? NO_DELIVERY,
    termDays: s.termDays,
    vat: s.vat,
    kpScheme: s.kpScheme ?? false,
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
    arrange: c.arrange,
    contourFlip: c.contourFlip,
    deposit: c.deposit,
    delivery: c.delivery,
    termDays: c.termDays,
    vat: c.vat,
    kpScheme: c.kpScheme,
    walls: c.walls.map((w) => ({ params: w.params, overrides: w.overrides, own: w.own, dir: w.dir, at: w.at })),
    prices: c.prices,
  }
}

/** Чи відрізняються ціни розрахунку від поточного довідника. */
export function pricesDiffer(a: Catalog, b: Catalog): boolean {
  if (a === b) return false
  if (a.paybackMonths !== b.paybackMonths || a.saleMarkup !== b.saleMarkup || a.depositPer100 !== b.depositPer100) return true
  return Object.keys(a.items).some((k) => {
    const x = a.items[k as ElementId]
    const y = b.items[k as ElementId]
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
    case 'view3d':
      return base(newCalc(CATALOG, [newWall({ height: 8, length: 12, levels: 2 })], 'cp-1', 'фасад корпусу 2'))
    case 'view3d-rect': {
      const long = { height: 8, length: 18, levels: 2 }
      const short = { height: 8, length: 12, levels: 1 }
      return base({ ...newCalc(CATALOG, [long, short, long, short].map((x) => newWall(x)), 'cp-1', 'склад, чотири фасади'), arrange: 'rect' })
    }
    case 'view3d-contour': {
      const sides: [Dir, number][] = [[0, 18], [1, 6], [2, 9], [1, 6], [2, 9], [3, 12]]
      const walls = sides.map(([dir, length], at): Wall => ({ ...newWall({ height: 8, length }), dir, at }))
      return base({ ...newCalc(CATALOG, walls, 'cp-1', 'корпус Г-подібний'), arrange: 'contour' })
    }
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
    case 'kp-scheme':
      return base(
        { ...newCalc(CATALOG, [newWall({ height: 8, length: 18, levels: 2 }), newWall({ height: 8, length: 12, levels: 1 })], 'cp-1', 'фасад корпусу 2'), kpScheme: true },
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
  | { type: 'kp-scheme'; value: boolean }
  | { type: 'reprice'; prices: Catalog }
  | { type: 'saved'; id: string; savedAt: string }
  | { type: 'select-wall'; id: string }
  | { type: 'add-wall' }
  /** Додати навпроти такі самі стіни: копії стін за номерами від 0. */
  | { type: 'copy-walls'; from: number[] }
  | { type: 'arrange'; value: Arrange }
  /** Поставити наявну стіну на план або повернути її. */
  | { type: 'contour-place'; id: string; dir: Dir }
  /** Лінія на плані: заповнює першу стіну без довжини або додає нову. */
  | { type: 'contour-draw'; dir: Dir; length: number; height: number | null }
  | { type: 'contour-undo' }
  | { type: 'contour-flip' }
  | { type: 'remove-wall'; id: string }
  /**
   * Зміна параметрів стіни. `reset` скидає правки за правилом Б2:
   * `all` — розмір, округлення, з домкратами / без; `levels` — настил і опори;
   * `anchors` — кріплення.
   */
  | { type: 'params'; id: string; patch: Partial<WallParams>; reset: 'all' | 'levels' | 'anchors' | 'none' }
  | { type: 'pick'; id: string; dim: 'height' | 'length'; pick: Pick }
  /** `value: null` — повернути розрахункову кількість. */
  | { type: 'override'; id: string; element: ElementId; value: number | null }
  /** Каталог: прибраний елемент повертається з розрахунковою кількістю. */
  | { type: 'kit-add'; id: string; elements: ElementId[] }
  | { type: 'kit-remove'; id: string; element: ElementId }
  | { type: 'kit-reset'; id: string }
  /**
   * Те саме для «Усі стіни». Нова сума ділиться між стінами, де елемент є і
   * його кількість не ставили вручну (`own`), пропорційно до `from` — кількостей по стінах до початку правки. Без `from`
   * цифри, набрані по дорозі (4 замість 44), псували б пропорцію.
   */
  | { type: 'override-all'; element: ElementId; value: number | null; from: number[] }
  | { type: 'kit-add-all'; elements: ElementId[] }
  | { type: 'kit-remove-all'; element: ElementId }
  | { type: 'kit-reset-all' }

function dropKeys(o: Overrides, keys: ElementId[]): Overrides {
  const next = { ...o }
  for (const k of keys) delete next[k]
  return next
}

function mapWall(s: Calculation, id: string, f: (w: Wall) => Wall): Calculation {
  return { ...s, walls: s.walls.map((w) => (w.id === id ? f(w) : w)) }
}

/** Позначка «вручну» живе, поки живе сама правка: скинули правку — зникла й вона. */
export function reducer(s: Calculation, a: Action): Calculation {
  const next = reduce(s, a)
  if (next.walls === s.walls) return next
  return { ...next, walls: next.walls.map((w) => (w.own.every((id) => w.overrides[id] != null) ? w : { ...w, own: w.own.filter((id) => w.overrides[id] != null) })) }
}

function reduce(s: Calculation, a: Action): Calculation {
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
    case 'kp-scheme':
      return { ...s, kpScheme: a.value }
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
    case 'copy-walls':
      return { ...s, walls: [...s.walls, ...a.from.map((i) => newWall(s.walls[i].params, { ...s.walls[i].overrides }, s.walls[i].own))] }
    case 'arrange':
      return { ...s, arrange: a.value }
    case 'contour-place':
      return { ...mapWall(s, a.id, (w) => ({ ...w, dir: a.dir, at: w.dir == null ? nextAt(s.walls) : w.at })), activeWallId: a.id }
    case 'contour-draw': {
      const blank = s.walls.find((w) => w.params.length == null)
      if (blank)
        return {
          ...mapWall(s, blank.id, (w) => ({ ...w, params: { ...w.params, length: a.length, lengthPick: null, height: w.params.height ?? a.height }, overrides: {}, dir: a.dir, at: nextAt(s.walls), drawn: true })),
          activeWallId: blank.id,
        }
      const w: Wall = { ...newWall({ length: a.length, height: a.height }), dir: a.dir, at: nextAt(s.walls), drawn: true }
      return { ...s, walls: [...s.walls, w], activeWallId: w.id }
    }
    case 'contour-undo': {
      const last = contourChain(s.walls).at(-1)
      if (!last) return s
      if (!last.drawn) return mapWall(s, last.id, (w) => ({ ...w, dir: null }))
      const rest = s.walls.filter((w) => w.id !== last.id)
      const walls = rest.length ? rest : [newWall()]
      return { ...s, walls, activeWallId: s.activeWallId === last.id ? walls[walls.length - 1].id : s.activeWallId }
    }
    case 'contour-flip':
      return { ...s, contourFlip: !s.contourFlip }
    case 'remove-wall': {
      if (s.walls.length < 2) return s
      const i = s.walls.findIndex((w) => w.id === a.id)
      const walls = s.walls.filter((w) => w.id !== a.id)
      return { ...s, walls, activeWallId: s.activeWallId === a.id ? walls[Math.max(0, i - 1)].id : s.activeWallId }
    }
    case 'params':
      return mapWall(s, a.id, (w) => ({
        ...w,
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
        return { ...w, overrides, own: [...w.own.filter((id) => id !== a.element), a.element] }
      })
    case 'kit-add':
      return mapWall(s, a.id, (w) => {
        const overrides = { ...w.overrides }
        for (const el of a.elements) delete overrides[el]
        return { ...w, overrides }
      })
    case 'kit-remove':
      return mapWall(s, a.id, (w) => ({ ...w, overrides: { ...w.overrides, [a.element]: null } }))
    case 'kit-reset':
      return mapWall(s, a.id, (w) => ({ ...w, overrides: {} }))
    case 'override-all': {
      const { element, value, from } = a
      if (value == null) return { ...s, walls: s.walls.map((w) => ({ ...w, overrides: dropKeys(w.overrides, [element]) })) }
      const bases = s.walls.map((w) => computeWall(w.params, w.overrides, s.prices).base)
      const target = s.walls.flatMap((w, i) => (bases[i] && inKit(element, w.overrides) ? [i] : []))
      const parts = shareTotal(
        value,
        target.map((i) => ({ from: from[i] ?? 0, base: bases[i]![element], own: ownQty(s.walls[i], element) })),
      )
      return {
        ...s,
        walls: s.walls.map((w, i) => {
          const k = target.indexOf(i)
          if (k < 0 || ownQty(w, element) != null) return w
          const rest = dropKeys(w.overrides, [element])
          return { ...w, overrides: parts[k] === bases[i]![element] ? rest : { ...rest, [element]: parts[k] } }
        }),
      }
    }
    case 'kit-add-all':
      return { ...s, walls: s.walls.map((w) => ({ ...w, overrides: dropKeys(w.overrides, a.elements) })) }
    case 'kit-remove-all':
      return { ...s, walls: s.walls.map((w) => ({ ...w, overrides: { ...w.overrides, [a.element]: null } })) }
    case 'kit-reset-all':
      return { ...s, walls: s.walls.map((w) => ({ ...w, overrides: {} })) }
  }
}

/** Елементи, яких немає в складі: у стіні `wall` або, без неї, в жодній з порахованих стін. */
export function removedElements(walls: Wall[], sized: boolean[], wall?: Wall): ElementId[] {
  const scope = wall ? [wall] : walls.filter((_, i) => sized[i])
  return ELEMENT_ORDER.filter((id) => scope.length > 0 && scope.every((w) => !inKit(id, w.overrides)))
}

/** Кількість, поставлена вручну саме в цій стіні; null — її немає. */
export const ownQty = (w: Wall, id: ElementId): number | null => (w.own.includes(id) ? (w.overrides[id] ?? null) : null)

export const hasOverrides = (w: Wall) => Object.keys(w.overrides).length > 0

/** Сьогодні в прототипі. */
export const TODAY = '2026-12-10'
