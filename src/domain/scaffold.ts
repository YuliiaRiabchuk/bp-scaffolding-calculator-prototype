/**
 * Розрахунок рамних лісів за таблицею «Расчет Лесов Киев», аркуш «Рамные леса»
 * (канон з 11.12.2026, docs/table-2026-12-11.md), і відповідями docs/questions.md.
 * Чисті функції, без React і без імпортів: файл запускається тестами через
 * `node --test` напряму (Node 24 знімає типи сам).
 *
 * Суми рахуються в точних числах; до цілих округлює тільки показ.
 */

export type ElementId =
  | 'frame-end'
  | 'frame-pass'
  | 'diagonal'
  | 'horizontal'
  | 'deck'
  | 'deck-support'
  | 'jack'
  | 'anchor'

export const ELEMENT_ORDER: ElementId[] = [
  'frame-end',
  'frame-pass',
  'diagonal',
  'horizontal',
  'deck',
  'deck-support',
  'jack',
  'anchor',
]

export interface CatalogItem {
  id: ElementId
  name: string
  /** Закупівельна ціна, грн. */
  price: number
  /** Вага, кг. */
  weight: number
}

export interface Catalog {
  items: Record<ElementId, CatalogItem>
  /** Окупність рамних лісів, місяців: за нею рахується доба. Місяць, 2 і 3 місяці додають 1, 2 і 3. */
  paybackMonths: number
  /** Націнка продажу, множник. */
  saleMarkup: number
  /** Застава за 100 м², грн. */
  depositPer100: number
}

export type Kind = 'standard' | 'nojacks'
export type Pick = 'down' | 'up'

export const SECTION_H = 2
export const SECTION_L = 3
/** Місяць у ставці за м² — 30,5 доби, як у таблиці. */
export const DAYS_IN_MONTH = 30.5

/* ─── Округлення до секції ─────────────────────────────────────────── */

export interface RoundOptions {
  down: number | null
  up: number
  /** Розмір кратний секції: варіант один. */
  exact: boolean
  /** Варіант за замовчуванням, коли підходять обидва. */
  preferred: Pick
}

/** Висота за замовчуванням менша, як у таблиці; довжина — більша (менеджер, 29.12.2026). */
export function roundOptions(actual: number, step: number, preferred: Pick = 'down'): RoundOptions | null {
  if (!Number.isFinite(actual) || actual <= 0) return null
  const k = actual / step
  // Захист від 9.000000001 після вводу з комою.
  const near = Math.round(k)
  if (Math.abs(k - near) < 1e-9) return { down: near * step, up: near * step, exact: true, preferred: 'up' }
  const down = Math.floor(k) * step
  const up = Math.ceil(k) * step
  if (down === 0) return { down: null, up, exact: false, preferred: 'up' }
  return { down, up, exact: false, preferred }
}

export function pickSize(opts: RoundOptions, pick: Pick | null): number {
  const p = pick ?? opts.preferred
  if (p === 'down' && opts.down != null) return opts.down
  return opts.up
}

/* ─── Комплектація ─────────────────────────────────────────────────── */

export interface KitInput {
  /** Округлена висота, м (кратна 2). */
  height: number
  /** Округлена довжина, м (кратна 3). */
  length: number
  levels: number
  levelsNoBoards: number
  anchors: boolean
  kind: Kind
}

export type Quantities = Record<ElementId, number>

export function zeroQuantities(): Quantities {
  return Object.fromEntries(ELEMENT_ORDER.map((id) => [id, 0])) as Quantities
}

export function kitQuantities(k: KitInput): Quantities {
  const up = k.height / SECTION_H
  const wide = k.length / SECTION_L
  const q = zeroQuantities()
  q['frame-end'] = up * 2
  q['frame-pass'] = up * (wide - 1)
  q.diagonal = Math.ceil(up * wide * 0.5)
  q.horizontal = Math.floor(up * wide * 1.5)
  q.deck = k.levels * k.length
  q['deck-support'] = ((k.levels + k.levelsNoBoards) * k.length) / SECTION_L * 2
  q.jack = k.kind === 'nojacks' ? 0 : (wide + 1) * 2
  // Правило менеджера замість формули таблиці: ряд кожні 4 м висоти, у ряду точка кожні 6 м і одна на краю.
  q.anchor = k.anchors ? Math.floor(k.height / 4) * (Math.ceil(k.length / 6) + 1) : 0
  return q
}

/** Які рядки залежать від якого параметра (Б2): решта правок переживає зміну. */
export const DEPENDS_ON_LEVELS: ElementId[] = ['deck', 'deck-support']
export const DEPENDS_ON_ANCHORS: ElementId[] = ['anchor']

/** Ручні правки складу: число — своя кількість, `null` — елемент прибрано з комплекту. */
export type Overrides = Partial<Record<ElementId, number | null>>

/** Елемент у складі, поки його не прибрали. */
export function inKit(id: ElementId, o: Overrides): boolean {
  return o[id] !== null
}

export function applyOverrides(base: Quantities, o: Overrides): Quantities {
  const q = { ...base }
  for (const id of ELEMENT_ORDER) {
    const v = o[id]
    if (v != null) q[id] = v
    else if (v === null) q[id] = 0
  }
  return q
}

/**
 * Ділить загальну кількість між стінами пропорційно до `weights`, цілими
 * штуками: сума завжди дорівнює `total`. Де ваги нульові — порівну.
 */
export function distribute(total: number, weights: number[]): number[] {
  if (!weights.length) return []
  const sum = weights.reduce((a, b) => a + b, 0)
  const w = sum > 0 ? weights : weights.map(() => 1)
  const all = sum > 0 ? sum : w.length
  const exact = w.map((x) => (total * x) / all)
  const out = exact.map(Math.floor)
  const order = exact.map((x, i) => ({ i, rest: x - out[i] })).sort((a, b) => b.rest - a.rest || a.i - b.i)
  const left = total - out.reduce((a, b) => a + b, 0)
  for (let k = 0; k < left; k++) out[order[k % order.length].i]++
  return out
}

/**
 * Нова сума на всі стіни. Стіна з `own` (кількість поставили в ній вручну)
 * лишається як є, решту суми ділять інші стіни. Менше за ручні кількості сума
 * не стає.
 */
export function shareTotal(total: number, walls: { from: number; base: number; own: number | null }[]): number[] {
  const free = walls.filter((w) => w.own == null)
  const left = Math.max(0, total - walls.reduce((n, w) => n + (w.own ?? 0), 0))
  const parts = distribute(left, free.map((w) => (free.some((f) => f.from > 0) ? w.from : w.base)))
  return walls.map((w) => w.own ?? parts[free.indexOf(w)])
}

/* ─── Перевірки ────────────────────────────────────────────────────── */

/** Рівнів, з настилом і без дощок разом, не більше, ніж секцій угору. */
export const maxLevels = (height: number): number => Math.floor(height / SECTION_H)

export function levelsError(height: number, levels: number, noBoards = 0): string | null {
  if (!Number.isInteger(levels) || levels < 0) return 'Рівнів настилу — ціле число від 0'
  if (levels > height / SECTION_H)
    return `На висоті ${height} м не більше ${maxLevels(height)} рівнів настилу`
  if (!Number.isInteger(noBoards) || noBoards < 0) return 'Рівнів без дощок — ціле число від 0'
  if (levels + noBoards > height / SECTION_H)
    return `На висоті ${height} м не більше ${maxLevels(height)} рівнів разом: з настилом і без дощок`
  return null
}

/** Таблиця перевіряє фактичну висоту, не округлену. */
export function passportWarning(actualHeight: number, anchors: boolean): boolean {
  return actualHeight > 10 && !anchors
}

/* ─── Гроші й вага ─────────────────────────────────────────────────── */

export const VAT_RATE = 0.2
/** Ціни таблиці з ПДВ: «Без ПДВ» ділить оренду й продаж на 1,2. Застави й доставки не стосується. */
export const vatFactor = (vat: boolean): number => (vat ? 1 : 1 / (1 + VAT_RATE))

export interface Totals {
  area: number
  weight: number
  purchase: number
  /** Оренда за строк: доба, місяць, 2 і 3 місяці (сума за весь строк). */
  rentDay: number
  rentMonth: number
  rent2Months: number
  rent3Months: number
  /** грн за м² за добу при оренді на місяць (місяць = 30,5 доби). */
  ratePerM2Day: number
  deposit: number
  sale: number
}

/**
 * Оренда за довільний термін КП (пропозиція): до 30 діб — за добовою ціною,
 * від 30, 60 і 90 діб — за ціною місяця, 2 і 3 місяців. На 30, 60 і 90 діб
 * дає рівно суми таблиці.
 */
export function rentForTerm(purchase: number, paybackMonths: number, days: number): number {
  const months = Math.min(3, Math.floor(days / 30))
  return (purchase / (paybackMonths + months) / 30) * days
}

export function totals(q: Quantities, height: number, length: number, c: Catalog): Totals {
  const area = height * length
  let weight = 0
  let purchase = 0
  for (const id of ELEMENT_ORDER) {
    const n = q[id]
    weight += n * c.items[id].weight
    purchase += n * c.items[id].price
  }
  const rent = (days: number) => rentForTerm(purchase, c.paybackMonths, days)
  const rentMonth = rent(30)
  return {
    area,
    weight,
    purchase,
    rentDay: rent(1),
    rentMonth,
    rent2Months: rent(60),
    rent3Months: rent(90),
    ratePerM2Day: area > 0 ? rentMonth / area / DAYS_IN_MONTH : 0,
    deposit: (area / 100) * c.depositPer100,
    sale: purchase * c.saleMarkup,
  }
}

export function sumTotals(list: Totals[]): Totals {
  const t: Totals = { area: 0, weight: 0, purchase: 0, rentDay: 0, rentMonth: 0, rent2Months: 0, rent3Months: 0, ratePerM2Day: 0, deposit: 0, sale: 0 }
  for (const x of list) {
    t.area += x.area
    t.weight += x.weight
    t.purchase += x.purchase
    t.rentDay += x.rentDay
    t.rentMonth += x.rentMonth
    t.rent2Months += x.rent2Months
    t.rent3Months += x.rent3Months
    t.deposit += x.deposit
    t.sale += x.sale
  }
  t.ratePerM2Day = t.area > 0 ? t.rentMonth / t.area / DAYS_IN_MONTH : 0
  return t
}

/* ─── Стіна цілком ─────────────────────────────────────────────────── */

export interface WallParams {
  /** Фактичні розміри, як ввів менеджер; null — поле порожнє. */
  height: number | null
  length: number | null
  /** Вибір округлення; null — за замовчуванням: висота менша, довжина більша. */
  heightPick: Pick | null
  lengthPick: Pick | null
  levels: number
  levelsNoBoards: number
  anchors: boolean
  kind: Kind
}

export interface WallResult {
  heightOpts: RoundOptions | null
  lengthOpts: RoundOptions | null
  height: number | null
  length: number | null
  levelsError: string | null
  passportWarning: boolean
  base: Quantities | null
  quantities: Quantities | null
  totals: Totals | null
}

export function computeWall(p: WallParams, overrides: Overrides, c: Catalog): WallResult {
  const heightOpts = p.height != null ? roundOptions(p.height, SECTION_H) : null
  const lengthOpts = p.length != null ? roundOptions(p.length, SECTION_L, 'up') : null
  const height = heightOpts ? pickSize(heightOpts, p.heightPick) : null
  const length = lengthOpts ? pickSize(lengthOpts, p.lengthPick) : null
  const err = height != null ? levelsError(height, p.levels, p.levelsNoBoards) : null
  const warn = p.height != null ? passportWarning(p.height, p.anchors) : false
  if (height == null || length == null || err) {
    return { heightOpts, lengthOpts, height, length, levelsError: err, passportWarning: warn, base: null, quantities: null, totals: null }
  }
  const base = kitQuantities({ height, length, levels: p.levels, levelsNoBoards: p.levelsNoBoards, anchors: p.anchors, kind: p.kind })
  const quantities = applyOverrides(base, overrides)
  return {
    heightOpts,
    lengthOpts,
    height,
    length,
    levelsError: null,
    passportWarning: warn,
    base,
    quantities,
    totals: totals(quantities, height, length, c),
  }
}

/** Оренда в місяць для іншого варіанта округлення одного виміру (Б3). */
export function rentFor(p: WallParams, dim: 'height' | 'length', pick: Pick, c: Catalog): number | null {
  const next: WallParams = dim === 'height' ? { ...p, heightPick: pick } : { ...p, lengthPick: pick }
  return computeWall(next, {}, c).totals?.rentMonth ?? null
}
