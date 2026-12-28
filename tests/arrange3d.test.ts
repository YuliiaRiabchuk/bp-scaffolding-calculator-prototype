import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aim, contourPlaces, rectPlaces, rowPlaces, type Dir, toWorld, type Place, type WallSize } from '../src/domain/arrange3d.ts'
import { FRAME_W, WALL_GAP } from '../src/domain/layout3d.ts'

const w = (wallLength: number, length = wallLength): WallSize => ({ wallLength, length })
/** Пляма лісів на землі: [x0, x1, z0, z1]. */
const foot = (p: Place, s: WallSize) => {
  const a = toWorld(p, 0, 0)
  const b = toWorld(p, s.length, FRAME_W)
  return [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z)]
}
const overlap = (a: number[], b: number[]) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 1e-9 && Math.min(a[3], b[3]) - Math.max(a[2], b[2]) > 1e-9
const noOverlap = (places: Place[], walls: WallSize[]) => {
  const f = places.map((p, i) => foot(p, walls[i]))
  f.forEach((a, i) => f.slice(i + 1).forEach((b, j) => assert.ok(!overlap(a, b), `${i} і ${i + 1 + j}`)))
}

test('прямокутник 24 × 12: контур замкнений, ліси зовні й не перетинаються', () => {
  const walls = [w(24), w(12), w(24), w(12)]
  const r = rectPlaces(walls)
  assert.equal(r.gap, null)
  noOverlap(r.places, walls)
  // Будівля — x 0..24, z −12..0; усі ліси за її межами на відступ.
  r.places.forEach((p, i) => {
    const [x0, x1, z0, z1] = foot(p, walls[i])
    const e = 1e-9
    assert.ok(x0 >= 24 + WALL_GAP - e || x1 <= -WALL_GAP + e || z0 >= WALL_GAP - e || z1 <= -12 - WALL_GAP + e, `стіна ${i + 1}`)
  })
})

test('прямокутник: ліси, округлені вгору чи вниз, теж не перетинаються', () => {
  for (const d of [-2, -1, 1, 2, 2.9]) {
    const walls = [w(24 - d, 24), w(12 - d, 12), w(24 - d, 24), w(12 - d, 12)]
    const r = rectPlaces(walls)
    assert.equal(r.gap, null)
    noOverlap(r.places, walls)
  }
})

test('прямокутник: різні протилежні стіни дають розрив і номери пари', () => {
  const r = rectPlaces([w(24), w(12), w(21), w(12)])
  assert.deepEqual(r.mismatch, [[0, 2]])
  assert.ok(Math.abs(Math.hypot(r.gap!.from.x, r.gap!.from.z) - 3) < 1e-9)
  assert.deepEqual(rectPlaces([w(24), w(12), w(21), w(9)]).mismatch, [[0, 2], [1, 3]])
})

test('прямокутник: пʼята стіна стоїть окремо праворуч, дві стіни — кут без розриву', () => {
  const walls = [w(24), w(12), w(24), w(12), w(9)]
  const r = rectPlaces(walls)
  noOverlap(r.places, walls)
  assert.equal(r.places[4].turn, 0)
  assert.equal(rectPlaces([w(24), w(12)]).gap, null)
})

test('ряд: стіни зліва направо без перетину', () => {
  const walls = [w(38, 36), w(10, 12), w(57)]
  const p = rowPlaces(walls)
  noOverlap(p, walls)
  assert.deepEqual(p.map((x) => x.x), [0, 41, 56])
})

const chain = (...x: [Dir, number][]) => x.map(([dir, l]) => ({ ...w(l), dir }))
/** Чи лежить центр лісів поза багатокутником контуру. */
const outside = (r: ReturnType<typeof contourPlaces>, i: number, s: WallSize) => {
  const c = toWorld(r.places[i], s.length / 2, FRAME_W / 2)
  let inside = false
  r.points.slice(0, -1).forEach((a, j) => {
    const b = r.points[j + 1]
    if (a.z > c.z !== b.z > c.z && c.x < ((b.x - a.x) * (c.z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  })
  return !inside
}
const L = chain([0, 18], [1, 6], [2, 9], [1, 6], [2, 9], [3, 12])

test('контур: прямокутник збігається з пресетом', () => {
  const walls = chain([0, 24], [1, 12], [2, 24], [3, 12])
  const r = contourPlaces(walls)
  assert.ok(r.closed)
  assert.equal(r.inner, 0)
  rectPlaces(walls).places.forEach((p, i) => {
    assert.equal(p.turn, r.places[i].turn)
    assert.ok(Math.hypot(p.x - r.places[i].x, p.z - r.places[i].z) < 1e-9)
  })
})

test('контур Г: замкнений, один внутрішній кут, ліси зовні за будь-якого напряму обходу', () => {
  // Той самий контур, намальований у зворотний бік.
  const back = [...L].reverse().map((x) => ({ ...x, dir: ((x.dir + 2) % 4) as Dir }))
  for (const walls of [L, back]) {
    const r = contourPlaces(walls)
    assert.ok(r.closed)
    assert.equal(r.inner, 1)
    walls.forEach((x, i) => assert.ok(outside(r, i, x), `стіна ${i + 1}`))
    const f = contourPlaces(walls, true)
    walls.forEach((x, i) => assert.ok(!outside(f, i, x), `двір, стіна ${i + 1}`))
    assert.equal(f.inner, 5)
  }
})

test('контур: відкритий П і пряма лінія', () => {
  const p = contourPlaces(chain([3, 9], [0, 12], [1, 9]))
  assert.equal(p.closed, false)
  assert.equal(p.inner, 0)
  noOverlap(p.places, chain([3, 9], [0, 12], [1, 9]))
  const line = contourPlaces(chain([0, 9], [0, 12]))
  assert.deepEqual(line.places.map((x) => [x.x, x.turn]), [[0, 0], [9, 0]])
})

test('контур: курсор дає прямий кут, крок 1 м, без ходу назад, і чіпляється до початку', () => {
  const o = { x: 0, z: 0 }
  assert.deepEqual(aim(o, { x: 12.3, z: 2 }, null, o), { dir: 0, length: 12 })
  assert.deepEqual(aim(o, { x: 1, z: -7.6 }, null, o), { dir: 1, length: 8 })
  // Назад по стіні не можна: береться другий напрям.
  assert.deepEqual(aim({ x: 12, z: 0 }, { x: 2, z: -3 }, 0, o), { dir: 1, length: 3 })
  assert.deepEqual(aim({ x: 12.4, z: -8 }, { x: 0.5, z: -8 }, 1, o), { dir: 2, length: 12.4 })
})
