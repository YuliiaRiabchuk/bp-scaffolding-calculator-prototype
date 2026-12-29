import { useEffect, useMemo, useState } from 'react'
import { ELEMENT_ORDER, type ElementId } from '@/domain/scaffold'
import type { Placed } from '@/domain/layout3d'
import { useCalc } from '@/state/calc-context'
import { useSceneData } from './scene-data'
import type { SceneData } from './scene'

const W = 698
const H = 460

/**
 * Схема всіх стін картинкою для КП: розстановка та сама, що в калькуляторі.
 * Якщо частини стін на плані немає, стіни стають у ряд, щоб у КП були всі.
 * Нестача елементів червоним не показується: це підказка менеджеру, не клієнту.
 */
export function useSchemeImage(on: boolean): { src: string | null; failed: boolean } {
  const { calc } = useCalc()
  const single = calc.walls.length === 1
  const picked = useSceneData(single ? 'one' : calc.arrange === 'one' ? 'row' : calc.arrange)
  const row = useSceneData('row')
  const source = !single && (picked.offPlan.length > 0 || picked.data.walls.length === 0) ? row.data : picked.data
  const data = useMemo<SceneData>(
    () => ({
      ...source,
      gap: null,
      print: true,
      walls: source.walls.map((w) => ({
        ...w,
        active: false,
        label: source.walls.length > 4 ? `${calc.walls.findIndex((x) => x.id === w.id) + 1}` : w.label,
        items: Object.fromEntries(ELEMENT_ORDER.map((id) => [id, { ...w.items[id], missing: [] }])) as unknown as Record<ElementId, Placed>,
      })),
    }),
    [source, calc.walls],
  )
  const [shot, setShot] = useState<{ src: string | null; failed: boolean }>({ src: null, failed: false })
  useEffect(() => {
    if (!on || !data.walls.length) return
    let off = false
    setShot({ src: null, failed: false })
    import('./scene')
      .then(({ snapshot }) => {
        if (!off) setShot({ src: snapshot(data, W, H), failed: false })
      })
      .catch(() => !off && setShot({ src: null, failed: true }))
    return () => {
      off = true
    }
  }, [on, data])
  return shot
}
