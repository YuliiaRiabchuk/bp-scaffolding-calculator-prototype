import { createContext, useCallback, useContext, useMemo, useReducer, useState, type Dispatch, type ReactNode } from 'react'
import { computeWall, sumTotals, type Catalog, type Totals, type WallResult } from '@/domain/scaffold'
import type { SavedCalc } from '@/mock/saved'
import { toast } from '@/components/ui/toast'
import { fromSaved, newCalc, pricesDiffer, reducer, toSaved, TODAY, type Action, type AppInit, type Calculation, type View } from './calc'

/**
 * Стан вкладки: поточний розрахунок, довідник директора, збережені, вигляд
 * (розрахунок / збережені / довідник) і прев'ю КП. Один на всі варіанти.
 */
interface CalcCtx {
  calc: Calculation
  dispatch: Dispatch<Action>
  /** Результат по кожній стіні, в порядку `calc.walls`, за цінами розрахунку. */
  results: WallResult[]
  /** Підсумок стін; застава — з ручною сумою, якщо її поставили. */
  total: Totals | null
  /** Застава за розрахунком, без ручної суми. */
  depositCalc: number | null
  catalog: Catalog
  setCatalog: (c: Catalog) => void
  /** Ціни розрахунку старіші за довідник: показати «Перерахувати». */
  stalePrices: boolean
  saved: SavedCalc[]
  save: () => void
  open: (s: SavedCalc) => void
  startNew: () => void
  view: View
  setView: (v: View) => void
  kpOpen: boolean
  setKpOpen: (v: boolean) => void
}

const Ctx = createContext<CalcCtx | null>(null)

export function calcTotals(walls: { params: Calculation['walls'][number]['params']; overrides: Calculation['walls'][number]['overrides'] }[], prices: Catalog): Totals | null {
  const list = walls.map((w) => computeWall(w.params, w.overrides, prices).totals).filter((t): t is Totals => t != null)
  return list.length ? sumTotals(list) : null
}

export function CalcProvider({ initial, children }: { initial: AppInit; children: ReactNode }) {
  const [calc, dispatch] = useReducer(reducer, initial.calc)
  const [catalog, setCatalog] = useState(initial.catalog)
  const [saved, setSaved] = useState(initial.saved)
  const [view, setView] = useState<View>(initial.view)
  const [kpOpen, setKpOpen] = useState(initial.kpOpen)

  const results = useMemo(() => calc.walls.map((w) => computeWall(w.params, w.overrides, calc.prices)), [calc.walls, calc.prices])
  const sum = useMemo(() => {
    const list = results.map((r) => r.totals).filter((t): t is Totals => t != null)
    return list.length ? sumTotals(list) : null
  }, [results])
  const total = useMemo(() => (sum && calc.deposit != null ? { ...sum, deposit: calc.deposit } : sum), [sum, calc.deposit])
  const depositCalc = sum?.deposit ?? null

  const save = useCallback(() => {
    if (!calc.walls.some((w) => w.params.height != null && w.params.length != null)) {
      toast('Нема що зберегти', 'Введіть розмір хоча б однієї стіни')
      return
    }
    const id = calc.savedId ?? `Р-00${170 + saved.length}`
    const entry = toSaved(calc, id, TODAY)
    setSaved((list) => [entry, ...list.filter((x) => x.id !== id)])
    dispatch({ type: 'saved', id, savedAt: TODAY })
    toast(calc.savedId ? 'Розрахунок оновлено' : 'Розрахунок збережено', `${id} · ${calc.client || 'без клієнта'}${calc.object ? `, ${calc.object}` : ''}`)
  }, [calc, saved.length])

  const open = useCallback((s: SavedCalc) => {
    dispatch({ type: 'load', calc: fromSaved(s) })
    setView('calc')
  }, [])

  const startNew = useCallback(() => {
    dispatch({ type: 'load', calc: newCalc(catalog) })
    setView('calc')
  }, [catalog])

  const value = useMemo<CalcCtx>(
    () => ({
      calc,
      dispatch,
      results,
      total,
      depositCalc,
      catalog,
      setCatalog,
      stalePrices: pricesDiffer(calc.prices, catalog),
      saved,
      save,
      open,
      startNew,
      view,
      setView,
      kpOpen,
      setKpOpen,
    }),
    [calc, results, total, depositCalc, catalog, saved, save, open, startNew, view, kpOpen],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCalc(): CalcCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useCalc must be used inside CalcProvider')
  return c
}
