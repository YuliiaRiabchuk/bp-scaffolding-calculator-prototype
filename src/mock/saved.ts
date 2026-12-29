import type { Arrange, Dir } from '@/domain/arrange3d'
import type { Catalog, ElementId, Overrides, WallParams } from '@/domain/scaffold'
import type { Delivery } from '@/state/calc'
import { CATALOG } from './catalog'

/**
 * Три збережені розрахунки-заглушки для сцен 7–9. Клієнти вигадані.
 * Кожен тримає знімок цін на дату збереження (questions.md, А3): суми
 * заморожені, поки менеджер не натисне «Перерахувати за поточними цінами».
 */
export interface SavedCalc {
  id: string
  counterpartyId: string | null
  client: string
  object: string
  savedAt: string
  manager: string
  /** Застава, поставлена вручну; немає — розрахункова. */
  deposit?: number | null
  delivery?: Delivery
  /** Розстановка стін на 3D-схемі. */
  arrange?: Arrange
  contourFlip?: boolean
  termDays: number
  vat: boolean
  kpScheme?: boolean
  walls: { params: WallParams; overrides: Overrides; own?: ElementId[]; dir?: Dir | null; at?: number }[]
  prices: Catalog
}

const p = (x: Partial<WallParams>): WallParams => ({
  height: 10,
  length: 57,
  heightPick: null,
  lengthPick: null,
  levels: 2,
  levelsNoBoards: 0,
  anchors: true,
  kind: 'standard',
  ...x,
})

/** Ціни до листопадового прайсу заводу: горизонталь 108, рама прохідна 705. */
const OCTOBER: Catalog = {
  ...CATALOG,
  items: {
    ...CATALOG.items,
    horizontal: { ...CATALOG.items.horizontal, price: 108 },
    'frame-pass': { ...CATALOG.items['frame-pass'], price: 705 },
  },
}

export const SAVED: SavedCalc[] = [
  {
    id: 'Р-00142',
    counterpartyId: 'cp-1',
    client: 'ТОВ «Схід-Буд»',
    object: 'фасад корпусу 2',
    savedAt: '2026-11-10',
    manager: 'Олена Коваль',
    termDays: 30,
    vat: true,
    walls: [{ params: p({}), overrides: {} }],
    prices: OCTOBER,
  },
  {
    id: 'Р-00151',
    counterpartyId: 'cp-2',
    client: 'Савчук Ігор Петрович',
    object: 'приватний будинок',
    savedAt: '2026-11-21',
    manager: 'Олена Коваль',
    termDays: 14,
    vat: false,
    walls: [
      { params: p({ height: 6, length: 9, levels: 1, anchors: false }), overrides: {} },
      { params: p({ height: 4, length: 6, levels: 1, anchors: false }), overrides: { jack: 0 } },
    ],
    prices: CATALOG,
  },
  {
    id: 'Р-00163',
    counterpartyId: 'cp-3',
    client: 'ТОВ «Монолит-Інвест»',
    object: 'ЖК «Липки», секція Б',
    savedAt: '2026-12-02',
    manager: 'Петро Мельник',
    termDays: 60,
    vat: true,
    walls: [{ params: p({ height: 9, length: 38, levels: 2, lengthPick: 'down' }), overrides: {} }],
    prices: CATALOG,
  },
]
