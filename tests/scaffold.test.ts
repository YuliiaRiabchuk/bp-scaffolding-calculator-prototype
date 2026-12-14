import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeWall, inKit, kitQuantities, roundOptions, pickSize, levelsError, passportWarning, rentForTerm, type WallParams } from '../src/domain/scaffold.ts'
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

test('сцена 1: контрольний приклад 10 × 57, 2 рівні, з домкратами, кріплення', () => {
  const r = computeWall(wall({}), {}, CATALOG)
  assert.deepEqual(r.quantities, {
    'frame-end': 10,
    'frame-pass': 90,
    diagonal: 48,
    horizontal: 142,
    deck: 114,
    'deck-support': 76,
    jack: 40,
    anchor: 9,
  })
  const t = r.totals!
  assert.equal(t.area, 570)
  close(t.purchase, 158219)
  close(t.rentDay, 659.25)
  close(t.rentMonth, 17579.89)
  close(t.rent2Months, 31643.8)
  close(t.rent3Months, 43150.64)
  close(t.ratePerM2Day, 1.0112, 0.0001)
  close(t.deposit, 17100)
  close(t.sale, 189862.8)
  close(t.weight, 4430.94)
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

test('сцена 3: без домкратів — зникають тільки домкрати', () => {
  const full = computeWall(wall({}), {}, CATALOG)
  const r = computeWall(wall({ kind: 'nojacks' }), {}, CATALOG)
  assert.deepEqual(r.quantities, { ...full.quantities, jack: 0 })
  close(r.totals!.purchase, 150579)
  close(r.totals!.rentMonth, 16731)
  close(r.totals!.weight, 4345.34)
})

test('таблиця за посиланням, як заповнена 11.12.2026: 8 × 12, настил на 3 рівнях', () => {
  const t = computeWall(wall({ height: 8, length: 12, levels: 3 }), {}, CATALOG).totals!
  // Клітинки D13, C11, D11, E11, F11, D12, D9, F4, D18.
  close(t.purchase, 36598)
  close(t.rentDay, 152.49)
  close(t.rentMonth, 4066.44)
  close(t.rent2Months, 7319.6)
  close(t.rent3Months, 9981.27)
  close(t.ratePerM2Day, 1.3888, 0.0001)
  close(t.sale, 43917.6)
  close(t.deposit, 2880)
  close(computeWall(wall({ height: 8, length: 12, levels: 3, kind: 'nojacks' }), {}, CATALOG).totals!.purchase, 34688)
})

test('оренда за термін КП: 30, 60, 90 діб дають суми таблиці, коротший термін — за добовою ціною', () => {
  close(rentForTerm(36598, 8, 14), (36598 / 8 / 30) * 14)
  close(rentForTerm(36598, 8, 30), 4066.44)
  close(rentForTerm(36598, 8, 60), 7319.6)
  close(rentForTerm(36598, 8, 90), 9981.27)
  close(rentForTerm(36598, 8, 120), (36598 / 11 / 30) * 120)
})

test('сцена 4: ручна правка — 0 домкратів, +20 діагоналей', () => {
  const r = computeWall(wall({}), { jack: 0, diagonal: 68 }, CATALOG)
  close(r.totals!.purchase, 158219 - 40 * 191 + 20 * 241)
  close(r.totals!.weight, 4430.94 - 40 * 2.14 + 20 * 5.75)
})

test('склад: прибраний елемент не рахується, доданий з каталогу рахується', () => {
  const r = computeWall(wall({}), { jack: null, 'base-plate': 40 }, CATALOG)
  close(r.totals!.purchase, 152979)
  close(r.totals!.weight, 4430.94 - 40 * 2.14 + 40)
  assert.equal(inKit('jack', { jack: null }), false)
  assert.equal(inKit('jack', { jack: 0 }), true)
  assert.equal(inKit('wheel', {}), false)
  assert.equal(inKit('wheel', { wheel: 0 }), true)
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
  assert.equal(passportWarning(12, false), true)
  assert.equal(passportWarning(12, true), false)
  assert.equal(passportWarning(10, false), false)
})
