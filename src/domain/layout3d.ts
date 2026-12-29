/**
 * Розкладка рамних лісів у просторі: де стоїть кожен елемент комплектації.
 * Чисті функції без Three.js, перевіряються тестами. Скільки місць дає
 * розкладка, стільки штук рахує `kitQuantities`: якщо цифри розходяться,
 * помилка або у формулі, або в правилі складання.
 *
 * Осі: x — уздовж стіни, y — вгору, z — від стіни назовні. Метри.
 * Рама стоїть поперек стіни: внутрішня стійка z = 0, зовнішня z = FRAME_W.
 *
 * Шаховий порядок хрестовин і бік кріплення — за малюнком 1 паспорта
 * хрестовинних риштувань 1,0 × 3,01 м. Креслень елементів не буде, тому висоти
 * кріплення й сітка захватів приблизні.
 */
import { ELEMENT_ORDER, SECTION_H, SECTION_L, type ElementId, type Quantities } from './scaffold.ts'

export const FRAME_W = 1
/** Відстань від внутрішньої стійки до стіни. Припущення. */
export const WALL_GAP = 0.3
/** На скільки домкрат піднімає нижню раму. Припущення. */
export const JACK_H = 0.25

/** Висота внутрішньої горизонталі від низу рами. Приблизна. */
const INNER_H = 1.75

export interface Spot {
  x: number
  y: number
  z: number
}

export interface LayoutInput {
  height: number
  length: number
  levels: number
  levelsNoBoards: number
}

/** Усі місця для елемента в порядку заповнення. */
export function slots(k: LayoutInput): Record<ElementId, Spot[]> {
  const up = Math.round(k.height / SECTION_H)
  const wide = Math.round(k.length / SECTION_L)
  const s = Object.fromEntries(ELEMENT_ORDER.map((id) => [id, [] as Spot[]])) as Record<ElementId, Spot[]>
  const spareDiagonals: Spot[] = []

  for (let i = 0; i < up; i++) {
    const y = i * SECTION_H
    s['frame-end'].push({ x: 0, y, z: 0 }, { x: k.length, y, z: 0 })
    for (let j = 1; j < wide; j++) s['frame-pass'].push({ x: j * SECTION_L, y, z: 0 })
    for (let j = 0; j < wide; j++) {
      const x = j * SECTION_L
      if ((i + j) % 2 === 0) {
        // Секція з хрестовиною зовні: горизонталь одна, з боку стіни, під верхом рами.
        s.diagonal.push({ x, y, z: FRAME_W })
        s.horizontal.push({ x, y: y + INNER_H, z: 0 })
      } else {
        // Секція без хрестовини: дві горизонталі зовні.
        spareDiagonals.push({ x, y, z: FRAME_W })
        s.horizontal.push({ x, y: y + 0.55, z: FRAME_W }, { x, y: y + 1.1, z: FRAME_W })
      }
    }
  }
  s.diagonal.push(...spareDiagonals)

  // Настил іде з нижнього рівня вгору (менеджер, 29.12.2026), рівні без дощок над ним.
  for (let l = 0; l < Math.min(up, k.levels + k.levelsNoBoards); l++) {
    const y = (l + 1) * SECTION_H
    for (let j = 0; j < wide; j++) s['deck-support'].push({ x: j * SECTION_L, y, z: 0.08 }, { x: j * SECTION_L, y, z: FRAME_W - 0.08 })
    if (l < k.levels) for (let m = 0; m < k.length; m++) s.deck.push({ x: m, y, z: 0 })
  }

  for (let j = 0; j <= wide; j++) s.jack.push({ x: j * SECTION_L, y: 0, z: 0 }, { x: j * SECTION_L, y: 0, z: FRAME_W })

  // Ряд кожні 4 м висоти, у ряду точка кожні 6 м і одна на краю.
  const cols = Math.ceil(k.length / 6) + 1
  for (let y = 4; y <= k.height; y += 4)
    for (let c = 0; c < cols; c++) s.anchor.push({ x: Math.min(c * 6, k.length), y: y - 0.25, z: 0 })
  return s
}

export interface Placed {
  /** Стоять на схемі. */
  placed: Spot[]
  /** Місця за розрахунком, на які не вистачає штук: менеджер зменшив кількість. */
  missing: Spot[]
  /** Штук більше, ніж місць на прямій стіні. */
  unplaced: number
}

export function layout(k: LayoutInput, base: Quantities, q: Quantities): Record<ElementId, Placed> {
  const all = slots(k)
  return Object.fromEntries(
    ELEMENT_ORDER.map((id) => {
      const n = Math.max(0, Math.floor(q[id]))
      return [id, { placed: all[id].slice(0, n), missing: all[id].slice(n, Math.max(n, base[id])), unplaced: Math.max(0, n - all[id].length) }]
    }),
  ) as Record<ElementId, Placed>
}
