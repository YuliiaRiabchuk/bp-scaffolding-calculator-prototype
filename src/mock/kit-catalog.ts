import type { ElementId } from '../domain/scaffold'

/**
 * Дані каталогу комплектуючих, яких немає в довіднику цін: категорія, код і
 * наявність. Усе умовне: елементи лісів у номенклатурі CRM ще не заведені.
 */
export const KIT_CATEGORIES = ['Рами', "Зв'язки й горизонталі", 'Настил і опори', 'Основа й кріплення'] as const

export const KIT_META: Record<ElementId, { category: number; code: string; stock: number }> = {
  'frame-end': { category: 0, code: 'НОМ-04101', stock: 60 },
  'frame-pass': { category: 0, code: 'НОМ-04108', stock: 97 },
  diagonal: { category: 1, code: 'НОМ-04115', stock: 134 },
  horizontal: { category: 1, code: 'НОМ-04122', stock: 171 },
  deck: { category: 2, code: 'НОМ-04129', stock: 68 },
  'deck-support': { category: 2, code: 'НОМ-04136', stock: 105 },
  jack: { category: 3, code: 'НОМ-04143', stock: 142 },
  anchor: { category: 3, code: 'НОМ-04150', stock: 179 },
}
