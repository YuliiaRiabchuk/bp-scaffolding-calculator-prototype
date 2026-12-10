/**
 * Розрахунок рамних лісів за BRIEF.md §3 і відповідями docs/questions.md.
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
  | 'horizontal-econom'
  | 'deck'
  | 'deck-support'
  | 'jack'
  | 'anchor'

export const ELEMENT_ORDER: ElementId[] = [
  'frame-end',
  'frame-pass',
  'diagonal',
  'horizontal',
  'horizontal-econom',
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
  /** Окупність рамних лісів, місяців. */
  paybackMonths: number
  /** Націнка продажу, множник. */
  saleMarkup: number
  /** Застава за 100 м², грн. */
  depositPer100: number
}

export type Kind = 'standard' | 'econom'
export type Pick = 'down' | 'up'

export const SECTION_H = 2
export const SECTION_L = 3

/* ─── Округлення до секції ─────────────────────────────────────────── */

export interface RoundOptions {
  down: number | null
  up: number
  /** Розмір кратний секції: варіант один. */
  exact: boolean
  /** Варіант за замовчуванням: найближчий, при рівній відстані більший. */
  preferred: Pick
}

export function roundOptions(actual: number, step: number): RoundOptions | null {
  if (!Number.isFinite(actual) || actual <= 0) return null
  const k = actual / step
  // Захист від 9.000000001 після вводу з комою.
  const near = Math.round(k)
  if (Math.abs(k - near) < 1e-9) return { down: near * step, up: near * step, exact: true, preferred: 'up' }
  const down = Math.floor(k) * step
  const up = Math.ceil(k) * step
  if (down === 0) return { down: null, up, exact: false, preferred: 'up' }
  const preferred: Pick = actual - down < up - actual ? 'down' : 'up'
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
  const econom = k.kind === 'econom'
  const q = zeroQuantities()
  q['frame-end'] = up * 2
  q['frame-pass'] = up * (wide - 1)
  q.diagonal = Math.ceil(up * wide * 0.5)
  if (econom) q['horizontal-econom'] = Math.floor(up * wide * 1.2)
  else q.horizontal = Math.floor(up * wide * 1.5)
  q.deck = k.levels * k.length
  q['deck-support'] = ((k.levels + k.levelsNoBoards) * k.length) / SECTION_L * 2
  q.jack = econom ? 0 : (wide + 1) * 2
  q.anchor =
    !econom && k.anchors && k.height >= 10 ? Math.floor(((k.height - 8) / 2) * Math.floor(wide / 2)) : 0
  return q
}

/** Які рядки залежать від якого параметра (Б2): решта правок переживає зміну. */
export const DEPENDS_ON_LEVELS: ElementId[] = ['deck', 'deck-support']
export const DEPENDS_ON_ANCHORS: ElementId[] = ['anchor']

export type Overrides = Partial<Record<ElementId, number>>

export function applyOverrides(base: Quantities, o: Overrides): Quantities {
  const q = { ...base }
  for (const id of ELEMENT_ORDER) {
    const v = o[id]
    if (v != null) q[id] = v
  }
  return q
}

/* ─── Перевірки ────────────────────────────────────────────────────── */

export function levelsError(height: number, levels: number): string | null {
  if (!Number.isInteger(levels) || levels < 0) return 'Рівнів настилу — ціле число від 0'
  if (levels > height / SECTION_H)
    return `На висоті ${height} м не більше ${Math.floor(height / SECTION_H)} рівнів настилу`
  return null
}

export function passportWarning(height: number, anchors: boolean, kind: Kind): boolean {
  return height > 10 && (!anchors || kind === 'econom')
}

/* ─── Гроші й вага ─────────────────────────────────────────────────── */

export interface Totals {
  area: number
  weight: number
  purchase: number
  rentMonth: number
  /** грн за м² за добу. */
  ratePerM2Day: number
  deposit: number
  sale: number
}

export function totals(q: Quantities, height: number, length: number, c: Catalog): Totals {
  const area = height * length
  let weight = 0
  let purchase = 0
  for (const id of ELEMENT_ORDER) {
    weight += q[id] * c.items[id].weight
    purchase += q[id] * c.items[id].price
  }
  const rentMonth = purchase / c.paybackMonths
  return {
    area,
    weight,
    purchase,
    rentMonth,
    ratePerM2Day: area > 0 ? rentMonth / area / 30 : 0,
    deposit: (area / 100) * c.depositPer100,
    sale: purchase * c.saleMarkup,
  }
}

export function sumTotals(list: Totals[]): Totals {
  const t: Totals = { area: 0, weight: 0, purchase: 0, rentMonth: 0, ratePerM2Day: 0, deposit: 0, sale: 0 }
  for (const x of list) {
    t.area += x.area
    t.weight += x.weight
    t.purchase += x.purchase
    t.rentMonth += x.rentMonth
    t.deposit += x.deposit
    t.sale += x.sale
  }
  t.ratePerM2Day = t.area > 0 ? t.rentMonth / t.area / 30 : 0
  return t
}

/* ─── Стіна цілком ─────────────────────────────────────────────────── */

export interface WallParams {
  /** Фактичні розміри, як ввів менеджер; null — поле порожнє. */
  height: number | null
  length: number | null
  /** Вибір округлення; null — за замовчуванням (найближчий). */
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
  const lengthOpts = p.length != null ? roundOptions(p.length, SECTION_L) : null
  const height = heightOpts ? pickSize(heightOpts, p.heightPick) : null
  const length = lengthOpts ? pickSize(lengthOpts, p.lengthPick) : null
  const err = height != null ? levelsError(height, p.levels) : null
  const warn = height != null ? passportWarning(height, p.anchors, p.kind) : false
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
