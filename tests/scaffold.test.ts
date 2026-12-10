import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeWall, kitQuantities, roundOptions, pickSize, levelsError, passportWarning, type WallParams } from '../src/domain/scaffold.ts'
import { CATALOG } from '../src/mock/catalog.ts'

const close = (a: number, b: number, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`)

const wall = (p: Partial<WallParams>): WallParams => ({
  height: 10,
  length: 57,
  heightPick: null,
  lengthPick: null,
  levels: 2,
  levelsNoBoards: 0,
  anchors: true,
  kind: 'standard',
  ...p,
})

test('сцена 1: контрольний приклад 10 × 57, 2 рівні, стандарт, кріплення', () => {
  const r = computeWall(wall({}), {}, CATALOG)
  assert.deepEqual(r.quantities, {
    'frame-end': 10,
    'frame-pass': 90,
    diagonal: 48,
    horizontal: 142,
    'horizontal-econom': 0,
    deck: 114,
    'deck-support': 76,
    jack: 40,
    anchor: 9,
  })
  const t = r.totals!
  assert.equal(t.area, 570)
  close(t.purchase, 250440)
  close(t.rentMonth, 31305)
  close(t.ratePerM2Day, 1.8307, 0.0001)
  close(t.deposit, 17100)
  close(t.sale, 295519.2)
  close(t.weight, 4299.18)
})

test('сцена 2: стіна 9 × 38 — 8/10 за замовчуванням 10, 36/39 за замовчуванням 39', () => {
  const h = roundOptions(9, 2)!
  assert.deepEqual([h.down, h.up, h.preferred], [8, 10, 'up'])
  const l = roundOptions(38, 3)!
  assert.deepEqual([l.down, l.up, l.preferred], [36, 39, 'up'])
  const l2 = roundOptions(37, 3)!
  assert.deepEqual([l2.down, l2.up, l2.preferred], [36, 39, 'down'])
  assert.equal(pickSize(l, 'down'), 36)
  const r = computeWall(wall({ height: 9, length: 38 }), {}, CATALOG)
  assert.equal(r.height, 10)
  assert.equal(r.length, 39)
  const r36 = computeWall(wall({ height: 9, length: 38, lengthPick: 'down' }), {}, CATALOG)
  assert.equal(r36.length, 36)
  assert.ok(r36.totals!.rentMonth < r.totals!.rentMonth)
})

test('округлення: кратний розмір — один варіант, менше секції — тільки більший', () => {
  assert.equal(roundOptions(57, 3)!.exact, true)
  const small = roundOptions(1.5, 2)!
  assert.equal(small.down, null)
  assert.equal(small.up, 2)
})

test('сцена 3: економ — без домкратів і кріплень, економ-горизонталь × 1,2 по 91 грн', () => {
  const r = computeWall(wall({ kind: 'econom' }), {}, CATALOG)
  const q = r.quantities!
  assert.equal(q.horizontal, 0)
  assert.equal(q['horizontal-econom'], 114)
  assert.equal(q.jack, 0)
  assert.equal(q.anchor, 0)
  close(r.totals!.purchase, 223774)
  close(r.totals!.rentMonth, 27971.75)
  close(r.totals!.sale, 264053.32)
  close(r.totals!.weight, 4141.92)
})

test('сцена 4: ручна правка — 0 домкратів, +20 діагоналей', () => {
  const r = computeWall(wall({}), { jack: 0, diagonal: 68 }, CATALOG)
  close(r.totals!.purchase, 250440 - 40 * 260 + 20 * 450)
  close(r.totals!.weight, 4299.18 - 40 * 2.14 + 20 * 4.8)
})

test('сцена 5: 8 × 12 — один рівень 8 опор і 12 настилів, два — 16 і 24', () => {
  const one = kitQuantities({ height: 8, length: 12, levels: 1, levelsNoBoards: 0, anchors: false, kind: 'standard' })
  const two = kitQuantities({ height: 8, length: 12, levels: 2, levelsNoBoards: 0, anchors: false, kind: 'standard' })
  assert.deepEqual([one['deck-support'], one.deck], [8, 12])
  assert.deepEqual([two['deck-support'], two.deck], [16, 24])
  for (const id of ['frame-end', 'frame-pass', 'diagonal', 'horizontal', 'jack', 'anchor'] as const) assert.equal(one[id], two[id])
})

test('сцена 6: 4 рівні на 6 м — помилка; 12 м без кріплень — попередження', () => {
  assert.ok(levelsError(6, 4))
  assert.equal(levelsError(6, 3), null)
  assert.equal(computeWall(wall({ height: 6, levels: 4 }), {}, CATALOG).quantities, null)
  assert.equal(passportWarning(12, false, 'standard'), true)
  assert.equal(passportWarning(12, true, 'standard'), false)
  assert.equal(passportWarning(10, false, 'standard'), false)
})
