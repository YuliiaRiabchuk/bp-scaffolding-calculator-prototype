import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ELEMENT_ORDER, kitQuantities } from '../src/domain/scaffold.ts'
import { layout } from '../src/domain/layout3d.ts'

const input = { height: 8, length: 12, levels: 1, levelsNoBoards: 0, anchors: false, kind: 'standard' as const }

test('3D: місць на схемі рівно стільки, скільки штук у комплектації', () => {
  let cases = 0
  for (let height = 2; height <= 30; height += 2)
    for (let length = 3; length <= 120; length += 3)
      for (const [levels, levelsNoBoards] of [[0, 0], [1, 0], [2, 1], [3, 0]])
        for (const anchors of [true, false])
          for (const kind of ['standard', 'nojacks'] as const) {
            if (levels + levelsNoBoards > height / 2) continue
            const k = { height, length, levels, levelsNoBoards, anchors, kind }
            const q = kitQuantities(k)
            const l = layout(k, q, q)
            for (const id of ELEMENT_ORDER) {
              assert.equal(l[id].placed.length, q[id], `${id} ${height} × ${length}`)
              assert.equal(l[id].missing.length + l[id].unplaced, 0, `${id} ${height} × ${length}`)
            }
            cases++
          }
  assert.ok(cases > 8000)
})

test('3D: контрольні приклади з handoff', () => {
  const row = (k: Partial<typeof input>) => ELEMENT_ORDER.map((id) => kitQuantities({ ...input, ...k })[id])
  assert.deepEqual(row({}), [8, 12, 8, 24, 12, 8, 10, 0])
  assert.deepEqual(row({ height: 6, length: 9 }), [6, 6, 5, 13, 9, 6, 8, 0])
  assert.deepEqual(row({ height: 4, length: 6, anchors: true }), [4, 2, 2, 6, 6, 4, 6, 2])
  assert.deepEqual(row({ height: 12, length: 12, anchors: true }), [12, 18, 12, 36, 12, 8, 10, 9])
  assert.deepEqual(row({ height: 10, length: 90, levels: 3, anchors: true }), [10, 145, 75, 225, 270, 180, 62, 32])
})

test('3D: елементи не виходять за розміри лісів і не збігаються в одній точці', () => {
  const k = { ...input, height: 10, length: 57, levels: 2, anchors: true }
  const q = kitQuantities(k)
  for (const [id, p] of Object.entries(layout(k, q, q))) {
    assert.equal(new Set(p.placed.map((s) => `${s.x}|${s.y}|${s.z}`)).size, p.placed.length, id)
    for (const s of p.placed) assert.ok(s.x >= 0 && s.x <= 57 && s.y >= 0 && s.y <= 10 && s.z >= 0 && s.z <= 1, id)
  }
})

test('3D: настил іде знизу вгору, рівні без дощок над ним', () => {
  const k = { ...input, length: 6, levels: 2, levelsNoBoards: 1 }
  const q = kitQuantities(k)
  const l = layout(k, q, q)
  const ys = (id: 'deck' | 'deck-support') => [...new Set(l[id].placed.map((s) => s.y))]
  assert.deepEqual(ys('deck'), [2, 4])
  assert.deepEqual(ys('deck-support'), [2, 4, 6])
})

test('3D: менше штук — порожні місця, більше — залишок поза схемою', () => {
  const base = kitQuantities(input)
  const less = layout(input, base, { ...base, horizontal: 20 }).horizontal
  assert.deepEqual([less.placed.length, less.missing.length, less.unplaced], [20, 4, 0])
  const more = layout(input, base, { ...base, jack: 13 }).jack
  assert.deepEqual([more.placed.length, more.missing.length, more.unplaced], [10, 0, 3])
})
