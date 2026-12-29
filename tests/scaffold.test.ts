import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeWall, distribute, shareTotal, inKit, kitQuantities, roundOptions, pickSize, levelsError, passportWarning, rentForTerm, vatFactor, type WallParams } from '../src/domain/scaffold.ts'
import { CATALOG } from '../src/mock/catalog.ts'

const close = (a: number, b: number, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`)

/** Кріплень на 10 × 57 за формулою таблиці. Калькулятор рахує за правилом менеджера, 22; гроші звіряємо з таблицею на її 9. */
const T = { anchor: 9 }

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
    anchor: 22,
  })
  const t = computeWall(wall({}), T, CATALOG).totals!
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

test('сцена 2: стіна 9 × 38 — за замовчуванням висота вниз, довжина вгору: 8 і 39', () => {
  const h = roundOptions(9, 2)!
  assert.deepEqual([h.down, h.up, h.preferred], [8, 10, 'down'])
  const l = roundOptions(38, 3, 'up')!
  assert.deepEqual([l.down, l.up, l.preferred], [36, 39, 'up'])
  const l2 = roundOptions(37, 3, 'up')!
  assert.deepEqual([l2.down, l2.up, l2.preferred], [36, 39, 'up'])
  assert.equal(pickSize(l, 'up'), 39)
  const r = computeWall(wall({ height: 9, length: 38 }), {}, CATALOG)
  assert.equal(r.height, 8)
  assert.equal(r.length, 39)
  const r36 = computeWall(wall({ height: 9, length: 38, lengthPick: 'down' }), {}, CATALOG)
  assert.equal(r36.length, 36)
  assert.ok(r.totals!.rentMonth > r36.totals!.rentMonth)
})

test('округлення: кратний розмір — один варіант, менше секції — тільки більший', () => {
  assert.equal(roundOptions(57, 3)!.exact, true)
  const small = roundOptions(1.5, 2)!
  assert.equal(small.down, null)
  assert.equal(small.up, 2)
})

test('сцена 3: без домкратів — зникають тільки домкрати', () => {
  const full = computeWall(wall({}), T, CATALOG)
  const r = computeWall(wall({ kind: 'nojacks' }), T, CATALOG)
  assert.deepEqual(r.quantities, { ...full.quantities, jack: 0 })
  close(r.totals!.purchase, 150579)
  close(r.totals!.rentMonth, 16731)
  close(r.totals!.weight, 4345.34)
})

test('таблиця за посиланням, як заповнена 11.12.2026: 8 × 12, настил на 3 рівнях', () => {
  const t = computeWall(wall({ height: 8, length: 12, levels: 3 }), { anchor: 0 }, CATALOG).totals!
  // Клітинки D13, C11, D11, E11, F11, D12, D9, F4, D18.
  close(t.purchase, 36598)
  close(t.rentDay, 152.49)
  close(t.rentMonth, 4066.44)
  close(t.rent2Months, 7319.6)
  close(t.rent3Months, 9981.27)
  close(t.ratePerM2Day, 1.3888, 0.0001)
  close(t.sale, 43917.6)
  close(t.deposit, 2880)
  close(computeWall(wall({ height: 8, length: 12, levels: 3, kind: 'nojacks' }), { anchor: 0 }, CATALOG).totals!.purchase, 34688)
})

test('оренда за термін КП: 30, 60, 90 діб дають суми таблиці, коротший термін — за добовою ціною', () => {
  close(rentForTerm(36598, 8, 14), (36598 / 8 / 30) * 14)
  close(rentForTerm(36598, 8, 30), 4066.44)
  close(rentForTerm(36598, 8, 60), 7319.6)
  close(rentForTerm(36598, 8, 90), 9981.27)
  close(rentForTerm(36598, 8, 120), (36598 / 11 / 30) * 120)
})

test('сцена 4: ручна правка — 0 домкратів, +20 діагоналей', () => {
  const r = computeWall(wall({}), { ...T, jack: 0, diagonal: 68 }, CATALOG)
  close(r.totals!.purchase, 158219 - 40 * 191 + 20 * 241)
  close(r.totals!.weight, 4430.94 - 40 * 2.14 + 20 * 5.75)
})

test('склад: прибраний елемент не рахується', () => {
  const r = computeWall(wall({}), { ...T, jack: null }, CATALOG)
  close(r.totals!.purchase, 150579)
  close(r.totals!.weight, 4430.94 - 40 * 2.14)
  assert.equal(inKit('jack', { jack: null }), false)
  assert.equal(inKit('jack', { jack: 0 }), true)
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
  // Балки без дощок теж займають рівень: інакше вони в ціні, а поставити їх нема куди.
  assert.equal(levelsError(8, 3, 1), null)
  assert.ok(levelsError(8, 4, 1))
  assert.equal(computeWall(wall({ height: 8, levels: 4, levelsNoBoards: 1 }), {}, CATALOG).quantities, null)
  assert.equal(passportWarning(12, false), true)
  assert.equal(passportWarning(12, true), false)
  assert.equal(passportWarning(10, false), false)
})

test('ПДВ: суми таблиці з ПДВ, без ПДВ — поділені на 1,2', () => {
  const t = computeWall(wall({}), T, CATALOG).totals!
  close(t.rentMonth * vatFactor(true), 17579.89)
  close(t.rentMonth * vatFactor(false), 14649.91)
})

test('формули таблиці: кожна клітинка аркуша «Рамные леса» на сітці розмірів', () => {
  const price = [774, 735, 241, 114, 167, 375, 191, 155]
  const kg = [14.9, 14.16, 5.75, 2.27, 12, 12.1, 2.14, 4]
  const ids = ['frame-end', 'frame-pass', 'diagonal', 'horizontal', 'deck', 'deck-support', 'jack', 'anchor'] as const
  let cases = 0
  for (let C3 = 2; C3 <= 31; C3 += 0.5)
    for (let C4 = 3; C4 <= 61; C4 += 0.5)
      for (const yes of [true, false])
        for (const [boards, bare] of [[1, 0], [1, 1]]) {
          const C23 = Math.trunc(C3 / 2) * 2
          const C24 = Math.trunc(C4 / 3) * 3
          const C26 = C23 / 2
          const C27 = C24 / 3
          const C = [
            C26 * 2, // C30
            C26 * C27 - C26, // C31
            Math.ceil(C26 * C27 * 0.5), // C34
            Math.floor(C26 * C27 * 1.5), // C35
            boards * C24, // C37
            (((bare + boards) * C24) / 3) * 2, // C38
            (C24 / 3 + 1) * 2, // C40
            yes ? Math.floor(C23 / 4) * (Math.ceil(C24 / 6) + 1) : 0, // правило менеджера замість C41
          ]
          const D13 = C.reduce((a, n, i) => a + n * price[i], 0)
          const p = wall({ height: C3, length: C4, levels: boards, levelsNoBoards: bare, anchors: yes, lengthPick: 'down' })
          // Рівнів більше, ніж секцій угору: таблиця рахує, калькулятор показує помилку.
          if (boards + bare > C26) {
            assert.ok(computeWall(p, {}, CATALOG).levelsError)
            continue
          }
          const r = computeWall(p, {}, CATALOG)
          assert.deepEqual(ids.map((id) => r.quantities![id]), C, `${C3} × ${C4}`)
          const t = r.totals!
          close(t.purchase, D13)
          close(t.weight, C.reduce((a, n, i) => a + n * kg[i], 0))
          close(t.rentDay, D13 / 8 / 30)
          close(t.rentMonth, D13 / 9)
          close(t.rent2Months, (D13 / 10) * 2)
          close(t.rent3Months, (D13 / 11) * 3)
          close(t.ratePerM2Day, D13 / 9 / 30.5 / (C23 * C24))
          close(t.deposit, ((C23 * C24) / 100) * 3000)
          close(t.sale, D13 * 1.2)
          close(computeWall({ ...p, kind: 'nojacks' }, {}, CATALOG).totals!.purchase, D13 - C[6] * 191)
          cases++
        }
  assert.ok(cases > 25000)
})

test('усі стіни: нова сума ділиться між стінами цілими штуками', () => {
  assert.deepEqual(distribute(56, [16, 12]), [32, 24])
  assert.deepEqual(distribute(10, [1, 1, 1]), [4, 3, 3])
  assert.deepEqual(distribute(0, [5, 7]), [0, 0])
  assert.deepEqual(distribute(5, [0, 0]), [3, 2])
  for (let n = 0; n < 200; n++) assert.equal(distribute(n, [40, 12, 7, 0, 3]).reduce((a, b) => a + b, 0), n)
})

test('нова сума не чіпає стін, де кількість поставили вручну', () => {
  const w = (from: number, own: number | null = null) => ({ from, base: 6, own })
  assert.deepEqual(shareTotal(68, [w(8), w(6), w(8), w(12, 12)]), [21, 15, 20, 12])
  assert.deepEqual(shareTotal(56, [w(8), w(6), w(8), w(6)]), [16, 12, 16, 12])
  assert.deepEqual(shareTotal(5, [w(8), w(12, 12)]), [0, 12])
  assert.deepEqual(shareTotal(18, [w(0), w(0), w(12, 12)]), [3, 3, 12])
  assert.deepEqual(shareTotal(40, [w(7, 7), w(12, 12)]), [7, 12])
})
