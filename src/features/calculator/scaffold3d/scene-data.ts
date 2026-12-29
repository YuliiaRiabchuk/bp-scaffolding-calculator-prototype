import { useMemo } from 'react'
import { layout } from '@/domain/layout3d'
import { contourPlaces, rectPlaces, rowPlaces, type Arrange } from '@/domain/arrange3d'
import { contourChain } from '@/state/calc'
import { useCalc } from '@/state/calc-context'
import type { SceneData, SceneWall } from './scene'

/** Стіни для схеми за вибраною розстановкою і що з ними не так. */
export function useSceneData(arrange: Arrange) {
  const { calc, results } = useCalc()
  const { walls, activeWallId, contourFlip } = calc
  return useMemo(() => {
    const chain = arrange === 'contour' ? contourChain(walls) : []
    const contour = arrange === 'contour' ? contourPlaces(chain.map((w, i) => ({ wallLength: w.params.length!, length: results[walls.indexOf(chain[i])].length ?? w.params.length!, dir: w.dir! })), contourFlip) : null
    const ready: { n: number; wall: Omit<SceneWall, 'place'> }[] = []
    const skipped: number[] = []
    walls.forEach((w, i) => {
      if (arrange === 'one' && w.id !== activeWallId) return
      if (contour && !chain.includes(w)) return
      const r = results[i]
      if (!r.quantities || !r.base || r.height == null || r.length == null) return void skipped.push(i + 1)
      const k = { height: r.height, length: r.length, levels: w.params.levels, levelsNoBoards: w.params.levelsNoBoards }
      ready.push({
        n: i + 1,
        wall: {
          id: w.id,
          // У контурі стін багато: повний підпис лише у вибраної, решта — номери.
          label: contour && chain.length > 4 && w.id !== activeWallId ? `${i + 1}` : `Стіна ${i + 1}: ${r.height} × ${r.length} м`,
          active: w.id === activeWallId,
          height: r.height,
          length: r.length,
          wallHeight: w.params.height!,
          wallLength: w.params.length!,
          items: layout(k, r.base, r.quantities),
        },
      })
    })
    const sizes = ready.map((x) => x.wall)
    // Стіна без розмірів ламає порядок кутів, тому прямокутник чекає на всі чотири.
    const rect = arrange === 'rect' && !skipped.some((n) => n <= 4) ? rectPlaces(sizes) : null
    const places = contour ? sizes.map((w) => contour.places[chain.findIndex((c) => c.id === w.id)]) : rect ? rect.places : rowPlaces(sizes)
    const data: SceneData = {
      walls: sizes.map((w, i) => ({ ...w, place: places[i] })),
      many: arrange !== 'one' && walls.length > 1,
      building: (rect ?? contour) != null && sizes.length > 1,
      gap: rect?.gap ?? null,
    }
    const offPlan = contour ? walls.flatMap((w, i) => (chain.includes(w) ? [] : [i + 1])) : []
    return { data, skipped, rect, contour, offPlan }
  }, [walls, results, activeWallId, arrange, contourFlip])
}
