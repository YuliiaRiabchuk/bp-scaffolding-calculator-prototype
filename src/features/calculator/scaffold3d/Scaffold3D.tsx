import { useEffect, useMemo, useRef, useState } from 'react'
import { Maximize2, Minus, Plus, Scan } from 'lucide-react'
import { cn } from '@/lib/utils'
import { amount } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { ELEMENT_ORDER, EXTRA_ORDER, type ElementId } from '@/domain/scaffold'
import { layout } from '@/domain/layout3d'
import { contourPlaces, rectPlaces, rowPlaces, type Arrange } from '@/domain/arrange3d'
import { contourChain } from '@/state/calc'
import { ContourPlan } from './ContourPlan'
import { useCalc } from '@/state/calc-context'
import { ELEMENT_COLOR } from './colors'
import type { ScaffoldScene, SceneData, SceneWall, ViewId } from './scene'

/** 3D-схема стіни або всіх стін. Three.js вантажиться, лише коли схему відкрили. */
export function Scaffold3D() {
  const [full, setFull] = useState(false)
  const [plan, setPlan] = useState(true)
  return (
    <>
      {!full && <Viewer plan={plan} setPlan={setPlan} onFull={() => setFull(true)} />}
      <Dialog open={full} onOpenChange={setFull}>
        <DialogContent className="h-[calc(100vh-3rem)] max-w-[calc(100vw-3rem)] grid-rows-[auto_minmax(0,1fr)] gap-2 p-3 sm:max-w-[calc(100vw-3rem)]">
          <DialogTitle className="px-1">3D-схема</DialogTitle>
          <DialogDescription className="sr-only">Об’ємна схема лісів за комплектацією</DialogDescription>
          <Viewer plan={plan} setPlan={setPlan} />
        </DialogContent>
      </Dialog>
    </>
  )
}

/** «1», «1 і 3», «1, 2 і 3». */
const list = (n: number[]) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} і ${n[n.length - 1]}`)
const metres = (n: number) => n.toLocaleString('uk-UA', { maximumFractionDigits: 2 })

/** Стіни для схеми за вибраною розстановкою і що з ними не так. */
function useSceneData() {
  const { calc, results } = useCalc()
  const { walls, activeWallId, arrange, contourFlip } = calc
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

function Viewer({ onFull, plan, setPlan }: { onFull?: () => void; plan: boolean; setPlan: (v: boolean) => void }) {
  const { calc, results, dispatch } = useCalc()
  const { arrange } = calc
  const { data, skipped, rect, contour, offPlan } = useSceneData()
  const showPlan = arrange === 'contour' && plan
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<ScaffoldScene | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [focus, setFocus] = useState<ElementId | null>(null)
  const [view, setView] = useState<ViewId>('iso')

  const pick = useRef<Parameters<typeof import('./scene').createScene>[1]>(() => {})
  pick.current = (hit) => {
    if (!data.many) return setFocus((f) => (hit && f !== hit.element ? hit.element : null))
    if (hit) dispatch({ type: 'select-wall', id: hit.wallId })
  }

  useEffect(() => {
    let off = false
    import('./scene')
      .then(({ createScene }) => {
        if (off || !canvas.current) return
        scene.current = createScene(canvas.current, (hit) => pick.current(hit))
        setState('ready')
      })
      .catch(() => !off && setState('failed'))
    return () => {
      off = true
      scene.current?.dispose()
      scene.current = null
    }
  }, [])

  useEffect(() => {
    if (state === 'ready') scene.current?.setData(data)
  }, [state, data])
  useEffect(() => {
    if (state === 'ready') scene.current?.setFocus(focus)
  }, [state, focus])
  // Інша розстановка — інший габарит: камера знову показує все.
  const lastView = useRef(view)
  lastView.current = view
  useEffect(() => {
    if (state === 'ready') scene.current?.setView(lastView.current)
  }, [state, arrange])

  const sum = (id: ElementId, part: 'placed' | 'missing') => data.walls.reduce((n, w) => n + w.items[id][part].length, 0)
  const over = (id: ElementId) => data.walls.reduce((n, w) => n + w.items[id].unplaced, 0)
  const rows = ELEMENT_ORDER.filter((id) => sum(id, 'placed') + sum(id, 'missing') > 0)
  const extras = EXTRA_ORDER.filter((id) => calc.walls.some((w, i) => data.walls.some((x) => x.id === w.id) && (results[i].quantities?.[id] ?? 0) > 0))
  const name = (id: ElementId) => calc.prices.items[id].name
  const empty = data.walls.length === 0
  const levels = calc.walls.some((w, i) => (arrange !== 'one' || w.id === calc.activeWallId) && results[i].levelsError)

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="scaffold-3d">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-2 pb-2">
        <SegmentedControl<Arrange>
          size="sm"
          ariaLabel="Які стіни показати"
          value={arrange}
          onChange={(value) => dispatch({ type: 'arrange', value })}
          options={[
            { value: 'one', label: calc.walls.length > 1 ? `Стіна ${calc.walls.findIndex((w) => w.id === calc.activeWallId) + 1}` : 'Одна стіна', testId: 'arrange-one' },
            { value: 'row', label: 'Усі стіни', testId: 'arrange-row' },
            { value: 'rect', label: 'Прямокутник', testId: 'arrange-rect' },
            { value: 'contour', label: 'Свій контур', testId: 'arrange-contour' },
          ]}
        />
        {arrange === 'contour' && (
          <SegmentedControl<'plan' | '3d'>
            size="sm"
            ariaLabel="План або 3D"
            value={plan ? 'plan' : '3d'}
            onChange={(v) => setPlan(v === 'plan')}
            options={[
              { value: 'plan', label: 'План', testId: 'contour-plan' },
              { value: '3d', label: '3D', testId: 'contour-3d' },
            ]}
          />
        )}
        {arrange === 'contour' && !plan && !empty && skipped.length > 0 && <Hint danger>Без висоти або з помилкою, у 3D немає: стіна {list(skipped)}</Hint>}
        {arrange === 'contour' && !plan && !empty && offPlan.length > 0 && <Hint>Не на плані: стіна {list(offPlan)}</Hint>}
        {arrange === 'rect' && <RectHint skipped={skipped} mismatch={rect?.mismatch ?? []} />}
        {arrange === 'row' && skipped.length > 0 && !empty && <Hint>Без розмірів або з помилкою, на схемі немає: стіна {list(skipped)}</Hint>}
      </div>
      {showPlan && <ContourPlan onFull={onFull} />}
      <div className={cn('relative min-h-0 flex-1 bg-canvas', showPlan && 'hidden')}>
        <canvas ref={canvas} className={cn('absolute inset-0 size-full cursor-grab touch-none outline-none active:cursor-grabbing', empty && 'invisible')} aria-label={`3D-схема: ${data.walls.map((w) => w.label).join('; ')}`} role="img" />
        {(empty || state !== 'ready') && (
          <p className="absolute inset-0 grid place-items-center p-8 text-center text-body text-muted-fg">
            {empty
              ? levels
                ? 'Виправте кількість рівнів настилу, і схема з’явиться.'
                : arrange === 'contour'
                  ? contour?.places.length
                    ? 'Введіть висоту стін — тут з’явиться 3D-схема.'
                    : 'Поставте стіни на план, і вони з’являться в 3D.'
                  : 'Введіть висоту й довжину стіни — тут з’явиться 3D-схема лісів.'
              : state === 'loading'
                ? 'Завантажую схему…'
                : 'Схема не відкрилась: у браузері вимкнена 3D-графіка. Комплектація в списку порахована.'}
          </p>
        )}
        <div className="absolute left-2 top-2">
          <SegmentedControl<ViewId>
            size="sm"
            variant="solid"
            ariaLabel="Вид"
            value={view}
            onChange={(v) => {
              setView(v)
              scene.current?.setView(v)
            }}
            options={[
              { value: 'iso', label: 'Об’єм' },
              { value: 'front', label: 'Спереду' },
              { value: 'side', label: 'Збоку' },
              { value: 'top', label: 'Зверху' },
            ]}
          />
        </div>
        <div className="absolute right-2 top-2 flex gap-1">
          <Button variant="secondary" size="icon" className="size-7" aria-label="Наблизити" title="Наблизити" onClick={() => scene.current?.zoom(0.8)}>
            <Plus />
          </Button>
          <Button variant="secondary" size="icon" className="size-7" aria-label="Віддалити" title="Віддалити" onClick={() => scene.current?.zoom(1.25)}>
            <Minus />
          </Button>
          <Button variant="secondary" size="icon" className="size-7" aria-label="Показати все" title="Показати все" onClick={() => scene.current?.setView(view)}>
            <Scan />
          </Button>
          {onFull && (
            <Button variant="secondary" size="icon" className="size-7" aria-label="На весь екран" title="На весь екран" onClick={onFull} data-testid="3d-full">
              <Maximize2 />
            </Button>
          )}
        </div>
      </div>
      {!empty && !showPlan && (
        <div className="max-h-[45%] shrink-0 overflow-y-auto border-t border-border px-3 py-2">
          {data.many && <p className="px-1.5 pb-1 text-label text-muted-fg">Сума по стінах. Клік по стіні на схемі відкриває її параметри</p>}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-x-3" aria-label="Елементи на схемі">
            {rows.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={focus === id}
                  onClick={() => setFocus(focus === id ? null : id)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left text-label outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-fg',
                    focus === id && 'bg-accent-soft text-accent-fg hover:bg-accent-soft-hover',
                  )}
                  data-testid={`3d-${id}`}
                >
                  <span className="size-2.5 shrink-0 rounded-[2px]" style={{ background: ELEMENT_COLOR[id] }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate" title={name(id)}>
                    {name(id)}
                  </span>
                  <span className="tabular-nums font-medium">{amount(sum(id, 'placed'))}</span>
                </button>
              </li>
            ))}
          </ul>
          {rows.filter((id) => sum(id, 'missing') > 0).map((id) => (
            <p key={id} className="px-1.5 pt-1 text-label text-danger-fg">
              {name(id)}: бракує {amount(sum(id, 'missing'))} шт., місця на схемі червоні
            </p>
          ))}
          {rows.filter((id) => over(id) > 0).map((id) => (
            <p key={id} className="px-1.5 pt-1 text-label text-warning-fg">
              {name(id)}: {amount(over(id))} шт. понад розрахунок, на схемі не показані
            </p>
          ))}
          {extras.length > 0 && <p className="px-1.5 pt-1 text-label text-muted-fg">Не показані на схемі: {extras.map((id) => calc.prices.items[id].name).join(', ')}</p>}
          <p className="px-1.5 pt-1 text-label text-muted-fg">
            {data.building && 'Кути між рядами порожні: кожна стіна порахована окремо. '}
            {contour != null && contour.inner > 0 && 'На внутрішніх кутах сусідні ряди заходять один на одного. '}
            Форма елементів і місця кріплення приблизні, до креслень постачальника. Кількості з комплектації.
          </p>
        </div>
      )}
    </div>
  )
}

function Hint({ children, danger }: { children: React.ReactNode; danger?: boolean }) {
  return <span className={cn('text-label', danger ? 'text-danger-fg' : 'text-muted-fg')}>{children}</span>
}

/** Чого бракує прямокутнику. Стіни додає лише сам менеджер: від них росте сума. */
function RectHint({ skipped, mismatch }: { skipped: number[]; mismatch: [number, number][] }) {
  const { calc, dispatch } = useCalc()
  const n = calc.walls.length
  const bad = skipped.filter((x) => x <= 4)
  if (bad.length) return <Hint danger>Стіни стоять у ряд: у {bad.length > 1 ? 'стін' : 'стіни'} {list(bad)} немає розмірів або є помилка</Hint>
  if (n === 1) return <Hint>Потрібні чотири стіни. Додайте сусідню, протилежні можна буде скопіювати</Hint>
  if (n < 4)
    return (
      <>
        {n === 3 && <Hint>Немає стіни навпроти стіни 2</Hint>}
        <Button
          variant="secondary"
          size="small"
          title="Нові стіни додадуться в комплектацію й суму"
          onClick={() => dispatch({ type: 'copy-walls', from: n === 2 ? [0, 1] : [1] })}
          data-testid="copy-walls"
        >
          <Plus />
          {n === 2 ? 'Додати дві такі самі навпроти' : 'Додати таку саму навпроти'}
        </Button>
      </>
    )
  if (mismatch.length)
    return (
      <Hint danger>
        Контур не замкнений:{' '}
        {mismatch.map(([a, b]) => `стіни ${a + 1} і ${b + 1} — ${metres(calc.walls[a].params.length!)} і ${metres(calc.walls[b].params.length!)} м`).join('; ')}
      </Hint>
    )
  return n > 4 ? <Hint>У прямокутнику стіни 1–4, решта стоїть поруч</Hint> : null
}
