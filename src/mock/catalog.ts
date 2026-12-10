import type { Catalog } from '../domain/scaffold'

/**
 * Довідник елементів рамних лісів: ціни й ваги з таблиці «Расчёт лесов»
 * (аркуш «Рамные леса»). Економ-горизонталь — окремий елемент, 91 грн
 * (questions.md, А1). Редагує директор.
 */
export const CATALOG: Catalog = {
  items: {
    'frame-end': { id: 'frame-end', name: 'Рама торцева д. 42 мм (зі сходами)', price: 1300, weight: 12.5 },
    'frame-pass': { id: 'frame-pass', name: 'Рама прохідна д. 42 мм', price: 1100, weight: 11.17 },
    diagonal: { id: 'diagonal', name: "Зв'язок діагональний 3 м", price: 450, weight: 4.8 },
    horizontal: { id: 'horizontal', name: 'Горизонталь 3 м', price: 180, weight: 2.27 },
    'horizontal-econom': { id: 'horizontal-econom', name: 'Горизонталь 3 м економ', price: 91, weight: 2.27 },
    deck: { id: 'deck', name: "Настил 1 × 1 м дерев'яний", price: 300, weight: 14.06 },
    'deck-support': { id: 'deck-support', name: 'Опора настилу 3 м', price: 600, weight: 12.1 },
    jack: { id: 'jack', name: 'Домкрат', price: 260, weight: 2.14 },
    anchor: { id: 'anchor', name: 'Кріплення до стіни / захвати', price: 120, weight: 0.9 },
  },
  paybackMonths: 8,
  saleMarkup: 1.18,
  depositPer100: 3000,
}
