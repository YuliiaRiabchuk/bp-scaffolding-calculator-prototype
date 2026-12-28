/**
 * Форма елементів. Розміри в метрах, початок координат — точка кріплення
 * з `domain/layout3d.ts`. Замінити креслення постачальника = змінити
 * числа тут, розкладка й комплектація не чіпаються.
 *
 * Звідки розміри: крок 3 × 2 м, ширина 1,0 м, труба 42 мм — наша серія
 * «Варіант». Форма рами, розкосів і домкрата — за моделлю постачальника
 * (інша система, 0,75 м / 48 мм). Решта приблизна до креслень.
 */
import { BoxGeometry, CylinderGeometry, Quaternion, Vector3, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SECTION_H, SECTION_L, type ElementId } from '@/domain/scaffold'
import { FRAME_W, JACK_H, WALL_GAP } from '@/domain/layout3d'

type P = [number, number, number]
const UP = new Vector3(0, 1, 0)
const R = 0.021

function tube(a: P, b: P, r = R, sides = 8): BufferGeometry {
  const from = new Vector3(...a)
  const dir = new Vector3(...b).sub(from)
  const len = dir.length()
  const g = new CylinderGeometry(r, r, len, sides, 1)
  g.applyQuaternion(new Quaternion().setFromUnitVectors(UP, dir.normalize()))
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
  return g
}

function box(size: P, at: P): BufferGeometry {
  return new BoxGeometry(...size).translate(...at)
}

const W = FRAME_W
const H = SECTION_H
/** Штир, на який стає верхня рама. */
const SPIGOT = 0.15

function framePass(): BufferGeometry[] {
  return [
    tube([0, 0, 0], [0, H, 0]),
    tube([0, 0, W], [0, H, W]),
    tube([0, H - 0.02, 0], [0, H + SPIGOT, 0], 0.016),
    tube([0, H - 0.02, W], [0, H + SPIGOT, W], 0.016),
    box([0.04, 0.05, W], [0, H - 0.06, W / 2]),
    tube([0, H - 0.32, 0], [0, H - 0.08, 0.24], 0.012),
    tube([0, H - 0.32, W], [0, H - 0.08, W - 0.24], 0.012),
    tube([0, 0.1, 0], [0, 0.1, W], 0.016),
  ]
}

/** Торцева рама: та сама плюс драбина біля стійки з боку стіни. */
function frameEnd(): BufferGeometry[] {
  const rail = 0.36
  const g = [...framePass(), tube([0, 0.1, rail], [0, H - 0.06, rail], 0.016)]
  for (let y = 0.4; y < H - 0.15; y += 0.3) g.push(tube([0, y, 0], [0, y, rail], 0.012, 6))
  return g
}

const PARTS: Record<ElementId, () => BufferGeometry[]> = {
  'frame-end': frameEnd,
  'frame-pass': framePass,
  // Хрестовина 3,01 × 1,22: дві труби з болтом посередині.
  diagonal: () => [
    tube([0, 0.39, 0.03], [SECTION_L, 0.39 + 1.22, 0.03], 0.0135, 6),
    tube([0, 0.39 + 1.22, 0.05], [SECTION_L, 0.39, 0.05], 0.0135, 6),
  ],
  horizontal: () => [tube([0, 0, 0.03], [SECTION_L, 0, 0.03], 0.0135, 6)],
  deck: () => [box([0.985, 0.04, 0.94], [0.5, 0.05, W / 2]), box([0.05, 0.03, 0.9], [0.2, 0.015, W / 2]), box([0.05, 0.03, 0.9], [0.8, 0.015, W / 2])],
  'deck-support': () => [box([SECTION_L - 0.06, 0.06, 0.035], [SECTION_L / 2, -0.03, 0])],
  jack: () => [box([0.14, 0.012, 0.14], [0, -JACK_H + 0.006, 0]), tube([0, -JACK_H, 0], [0, 0.12, 0], 0.016), tube([0, -0.03, 0], [0, 0.005, 0], 0.034)],
  // Захват 0,7 м: від стійки до стіни, хомут на стійці, п'ятка на стіні.
  anchor: () => [tube([0.05, 0, 0.7 - WALL_GAP], [0.05, 0, -WALL_GAP], 0.02), box([0.12, 0.08, 0.08], [0.03, 0, 0]), box([0.12, 0.12, 0.015], [0.05, 0, -WALL_GAP + 0.008])],
}

const cache = new Map<ElementId, BufferGeometry>()

/** Геометрія одна на тип елемента, спільна для всіх копій. */
export function elementGeometry(id: ElementId): BufferGeometry {
  let g = cache.get(id)
  if (!g) {
    g = mergeGeometries(PARTS[id]())
    cache.set(id, g)
  }
  return g
}
