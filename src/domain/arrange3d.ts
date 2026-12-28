/**
 * Розстановка кількох стін на 3D-схемі. Змінює тільки вигляд: кількість і
 * гроші лишаються сумою окремих стін.
 *
 * Стіна у своїх координатах іде від x = 0 до x = wallLength, назовні дивиться
 * +z. Поворот `turn` — чверті оберту проти годинникової стрілки, якщо дивитись
 * згори: 0 — фасад до глядача, 1 — права стіна, 2 — задня, 3 — ліва.
 */
import { FRAME_W, WALL_GAP } from './layout3d.ts'

export type Arrange = 'one' | 'row' | 'rect' | 'contour'

export interface WallSize {
  /** Стіна, як ввів менеджер. */
  wallLength: number
  /** Ліси після округлення. */
  length: number
}

export interface Place {
  x: number
  z: number
  turn: 0 | 1 | 2 | 3
}

/** Проміжок між стінами, що стоять у ряд, м. */
export const ROW_GAP = 3

/** Точка стіни (вздовж, назовні) у координатах схеми. */
export function toWorld(p: Place, along: number, out: number): { x: number; z: number } {
  const [cos, sin] = [[1, 0], [0, 1], [-1, 0], [0, -1]][p.turn]
  return { x: p.x + along * cos + out * sin, z: p.z - along * sin + out * cos }
}

export function rowPlaces(walls: WallSize[], from = 0): Place[] {
  let x = from
  return walls.map((w) => {
    const place: Place = { x, z: 0, turn: 0 }
    x += Math.max(w.length, w.wallLength) + ROW_GAP
    return place
  })
}

export interface RectResult {
  places: Place[]
  /** Розрив контуру: де закінчилась остання стіна і де почалась перша. */
  gap: { from: { x: number; z: number }; to: { x: number; z: number } } | null
  /** Пари протилежних стін різної довжини, номери від 0. */
  mismatch: [number, number][]
}

/** Перші чотири стіни по черзі під прямим кутом, решта — в ряд праворуч. */
export function rectPlaces(walls: WallSize[]): RectResult {
  const sides = walls.slice(0, 4)
  let corner = { x: 0, z: 0 }
  const places: Place[] = sides.map((w, i) => {
    const turn = i as Place['turn']
    const at: Place = { ...corner, turn }
    // Ліси стоять назовні від кута будівлі на відступ від стіни.
    const origin = toWorld(at, 0, WALL_GAP)
    corner = toWorld(at, w.wallLength, 0)
    return { ...origin, turn }
  })
  const mismatch: [number, number][] = []
  if (sides.length === 4)
    for (const [a, b] of [[0, 2], [1, 3]] as [number, number][])
      if (Math.abs(sides[a].wallLength - sides[b].wallLength) > 1e-6) mismatch.push([a, b])
  let right = 0
  sides.forEach((w, i) => {
    for (const along of [0, Math.max(w.length, w.wallLength)]) right = Math.max(right, toWorld(places[i], along, FRAME_W).x)
  })
  places.push(...rowPlaces(walls.slice(4), right + ROW_GAP))
  return { places, gap: mismatch.length ? { from: corner, to: { x: 0, z: 0 } } : null, mismatch }
}

/* ─── Свій контур ──────────────────────────────────────────────────── */

/** Напрям стіни на плані: 0 — праворуч, 1 — вгору, 2 — ліворуч, 3 — вниз. */
export type Dir = 0 | 1 | 2 | 3
export interface Point {
  x: number
  z: number
}
export interface ContourWall extends WallSize {
  dir: Dir
}

export const opposite = (d: Dir) => ((d + 2) % 4) as Dir
const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z) < 1e-6

export interface ContourResult {
  /** Кути ланцюжка: на один більше, ніж стін. */
  points: Point[]
  places: Place[]
  closed: boolean
  /** Внутрішніх кутів: сусідні ряди лісів там заходять один на одного. */
  inner: number
}

/**
 * Стіни йдуть ланцюжком, кожна від кінця попередньої. Зовнішній бік
 * визначає обхід контуру: для Г і П це опуклий бік. `flip` ставить ліси з
 * іншого боку, наприклад у внутрішньому дворі.
 */
export function contourPlaces(walls: ContourWall[], flip = false): ContourResult {
  const points: Point[] = [{ x: 0, z: 0 }]
  for (const w of walls) points.push(toWorld({ ...points[points.length - 1], turn: w.dir }, w.wallLength, 0))
  const closed = walls.length > 2 && near(points[0], points[points.length - 1])

  // Площа зі знаком: додатна — обхід проти годинникової стрілки, ліси праворуч від ходу.
  const area = points.reduce((s, p, i) => {
    const q = points[(i + 1) % points.length]
    return s + (p.z * q.x - p.x * q.z) / 2
  }, 0)
  const reversed = area < -1e-6 !== flip

  const places = walls.map((w, i): Place => {
    const at: Place = reversed ? { ...points[i + 1], turn: opposite(w.dir) } : { ...points[i], turn: w.dir }
    return { ...toWorld(at, 0, WALL_GAP), turn: at.turn }
  })
  let inner = 0
  walls.forEach((w, i) => {
    const next = walls[i + 1] ?? (closed ? walls[0] : null)
    if (next && (next.dir - w.dir + 4) % 4 === (reversed ? 1 : 3)) inner++
  })
  return { points, places, closed, inner }
}

/**
 * Куди й на скільки метрів тягнеться лінія за курсором: прямий кут, крок 1 м,
 * не назад по щойно поставленій стіні. Біля рівня початку контуру довжина
 * підлаштовується точно під нього, щоб контур можна було замкнути.
 */
export function aim(from: Point, to: Point, prev: Dir | null, start: Point): { dir: Dir; length: number } {
  const dx = to.x - from.x
  const dz = to.z - from.z
  const h: Dir = dx >= 0 ? 0 : 2
  const v: Dir = dz <= 0 ? 1 : 3
  let dir = Math.abs(dx) >= Math.abs(dz) ? h : v
  if (prev != null && dir === opposite(prev)) dir = dir === h ? v : h
  const flat = dir % 2 === 0
  const raw = Math.abs(flat ? dx : dz)
  const toStart = flat ? (start.x - from.x) * (dir === 0 ? 1 : -1) : (start.z - from.z) * (dir === 3 ? 1 : -1)
  const length = toStart > 0.1 && Math.abs(raw - toStart) < 0.75 ? toStart : Math.max(1, Math.round(raw))
  return { dir, length: Math.round(length * 100) / 100 }
}
