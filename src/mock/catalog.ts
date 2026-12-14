import type { Catalog } from '../domain/scaffold'

/**
 * Довідник елементів рамних лісів: ціни й ваги з таблиці «Расчет Лесов Киев»,
 * аркуш «Рамные леса», станом на 11.12.2026. Редагує директор. Останні п'ять —
 * приклади додаткових комплектуючих: назви, ціни й ваги вигадані.
 */
export const CATALOG: Catalog = {
  items: {
    'frame-end': { id: 'frame-end', name: 'Рама торцева д. 42 мм (зі сходами)', price: 774, weight: 14.9 },
    'frame-pass': { id: 'frame-pass', name: 'Рама прохідна д. 42 мм', price: 735, weight: 14.16 },
    diagonal: { id: 'diagonal', name: "Зв'язок діагональний 3 м", price: 241, weight: 5.75 },
    horizontal: { id: 'horizontal', name: 'Горизонталь 3 м', price: 114, weight: 2.27 },
    deck: { id: 'deck', name: "Настил 1 × 1 м дерев'яний", price: 167, weight: 12 },
    'deck-support': { id: 'deck-support', name: 'Опора настилу 3 м', price: 375, weight: 12.1 },
    jack: { id: 'jack', name: 'Домкрат', price: 191, weight: 2.14 },
    anchor: { id: 'anchor', name: 'Кріплення до стіни / захвати', price: 155, weight: 4 },
    'base-plate': { id: 'base-plate', name: "П'ята опорна", price: 60, weight: 1 },
    wheel: { id: 'wheel', name: 'Колесо з гальмом', price: 450, weight: 3.5 },
    'diagonal-2': { id: 'diagonal-2', name: "Зв'язок діагональний 2 м", price: 190, weight: 4.2 },
    'horizontal-2': { id: 'horizontal-2', name: 'Горизонталь 2 м', price: 90, weight: 1.6 },
    'deck-metal': { id: 'deck-metal', name: 'Настил металевий 3 м', price: 900, weight: 18 },
  },
  paybackMonths: 8,
  saleMarkup: 1.2,
  depositPer100: 3000,
}
