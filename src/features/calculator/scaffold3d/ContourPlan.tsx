import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, FlipHorizontal2, Maximize2, Minus, Pencil, Plus, Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { parseNum } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { aim, contourPlaces, opposite, toWorld, type Dir, type Point } from '@/domain/arrange3d'
import { FRAME_W } from '@/domain/layout3d'
import { contourChain } from '@/state/calc'
import { useCalc } from '@/state/calc-context'

const ARROWS: { dir: Dir; key: string; name: string; Icon: typeof ArrowUp }[] = [
  { dir: 2, key: 'ArrowLeft', name: 'ліворуч', Icon: ArrowLeft },
  { dir: 1, key: 'ArrowUp', name: 'вгору', Icon: ArrowUp },
  { dir: 3, key: 'ArrowDown', name: 'вниз', Icon: ArrowDown },
  { dir: 0, key: 'ArrowRight', name: 'праворуч', Icon: ArrowRight },
]
const metres = (n: number) => n.toLocaleString('uk-UA', { maximumFractionDigits: 2 })

/**
 * План зверху: стіни йдуть ланцюжком від точки «Початок». Спершу на план
 * стають уже введені стіни (довжина відома, клік задає напрям), далі нові
 * лінії додають стіни в розрахунок.
 */
export function ContourPlan({ onFull }: { onFull?: () => void }) {
  const { calc, results, dispatch } = useCalc()
  const chain = contourChain(calc.walls)
  const number = (id: string) => calc.walls.findIndex((w) => w.id === id) + 1
  const plan = contourPlaces(
    chain.map((w) => ({ wallLength: w.params.length!, length: results[number(w.id) - 1].length ?? w.params.length!, dir: w.dir! })),
    calc.contourFlip,
  )
  const waiting = calc.walls.filter((w) => w.dir == null && w.params.length != null)
  const next = waiting[0] ?? null
  const active = chain.find((w) => w.id === calc.activeWallId) ?? null
  const start = plan.points[0]
  const end = plan.points[plan.points.length - 1]
  const last = chain.length ? chain[chain.length - 1].dir : null

  const [drawing, setDrawing] = useState(() => !plan.closed && (chain.length === 0 || next != null))
  const [cursor, setCursor] = useState<{ dir: Dir; length: number } | null>(null)
  const [typed, setTyped] = useState('')
  const [height, setHeight] = useState(() => {
    const h = calc.walls.find((w) => w.id === calc.activeWallId)?.params.height ?? calc.walls.find((w) => w.params.height != null)?.params.height
    return h == null ? '' : metres(h)
  })
  const [zoom, setZoom] = useState(1)
  const heightNum = parseNum(height)
  const heightOk = heightNum != null && heightNum > 0

  // Контур замкнувся — малювати більше нічого.
  useEffect(() => {
    if (plan.closed) setDrawing(false)
  }, [plan.closed])

  /* ─── Масштаб: увесь контур і місце, куди вести далі ─── */
  const box = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const xs = plan.points.map((p) => p.x)
  const zs = plan.points.map((p) => p.z)
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  const pad = drawing ? Math.max(8, Math.max(x1 - x0, z1 - z0) * 0.35) : 4
  const k = size.w ? Math.min(size.w / (Math.max(x1 - x0, 12) + pad * 2), size.h / (Math.max(z1 - z0, 8) + pad * 2)) * zoom : 1
  const px = (p: Point) => ({ x: size.w / 2 + (p.x - (x0 + x1) / 2) * k, y: size.h / 2 + (p.z - (z0 + z1) / 2) * k })

  /* ─── Малювання ─── */
  const typedNum = parseNum(typed)
  const lengthOf = (c: { length: number }) => next?.params.length ?? (typedNum != null && typedNum > 0 ? typedNum : c.length)
  const at = (e: MouseEvent) => {
    const r = svg.current!.getBoundingClientRect()
    const to = { x: (e.clientX - r.left - size.w / 2) / k + (x0 + x1) / 2, z: (e.clientY - r.top - size.h / 2) / k + (z0 + z1) / 2 }
    return aim(end, to, last, start)
  }
  const commit = (c: { dir: Dir; length: number } | null) => {
    if (!c || !drawing) return
    if (next) {
      dispatch({ type: 'contour-place', id: next.id, dir: c.dir })
      if (waiting.length === 1) setDrawing(false)
    } else dispatch({ type: 'contour-draw', dir: c.dir, length: lengthOf(c), height: heightOk ? heightNum : null })
    setTyped('')
    setCursor(null)
  }
  const startDrawing = () => {
    setDrawing(true)
    svg.current?.focus()
  }
  const onKey = (e: KeyboardEvent) => {
    if (!drawing) return
    const arrow = ARROWS.find((a) => a.key === e.key)
    if (arrow) {
      if (last == null || arrow.dir !== opposite(last)) setCursor((c) => ({ dir: arrow.dir, length: c?.length ?? 3 }))
    } else if (/^[\d.,]$/.test(e.key) && !next) setTyped((t) => t + e.key)
    else if (e.key === 'Backspace' && typed) setTyped((t) => t.slice(0, -1))
    else if (e.key === 'Enter') commit(cursor)
    else if (e.key === 'Escape') {
      setDrawing(false)
      setCursor(null)
      setTyped('')
      e.stopPropagation()
    } else return
    e.preventDefault()
  }

  const ghost = drawing && cursor ? { from: px(end), to: px(toWorld({ ...end, turn: cursor.dir }, lengthOf(cursor), 0)), length: lengthOf(cursor) } : null
  // Повернути стіну не можна туди, де вона ляже на сусідню.
  const i = active ? chain.indexOf(active) : -1
  const blocked = (d: Dir) => [chain[i - 1], chain[i + 1]].some((w) => w && w.dir === opposite(d))

  const status = drawing
    ? next
      ? `Ставите стіну ${number(next.id)}, ${metres(next.params.length!)} м: клацніть, у який бік вона йде`
      : (chain.length === 0 ? 'Ведіть мишею від точки «Початок» і клацніть, де стіна закінчується. ' : '') + 'Кожна нова лінія додає стіну в розрахунок і суму. Довжину можна набрати цифрами й натиснути Enter'
    : waiting.length
      ? `Не на плані: ${waiting.map((w) => `стіна ${number(w.id)}`).join(', ')}`
      : plan.closed
        ? 'Контур замкнений'
        : 'Контур відкритий'

  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden bg-canvas" ref={box}>
        <svg
          ref={svg}
          width={size.w}
          height={size.h}
          tabIndex={0}
          role="application"
          aria-label="План контуру: стрілки задають напрям, цифри — довжину, Enter ставить стіну"
          className={cn('absolute inset-0 select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-fg', drawing && 'cursor-crosshair')}
          onMouseMove={(e) => drawing && setCursor(at(e))}
          onMouseLeave={() => setCursor(null)}
          onClick={(e) => commit(at(e))}
          onKeyDown={onKey}
          data-testid="contour-svg"
        >
          <defs>
            <pattern id="plan-grid" width={3 * k} height={3 * k} patternUnits="userSpaceOnUse" x={px({ x: 0, z: 0 }).x} y={px({ x: 0, z: 0 }).y}>
              {k > 7 && <path d={[1, 2].map((n) => `M${n * k} 0V${3 * k}M0 ${n * k}H${3 * k}`).join('')} stroke="#ebe7e2" fill="none" />}
              <path d={`M0 0V${3 * k}M0 0H${3 * k}`} stroke="#d6d1cb" fill="none" />
            </pattern>
          </defs>
          <rect width={size.w} height={size.h} fill="url(#plan-grid)" />
          {plan.closed && <polygon points={plan.points.map((p) => `${px(p).x},${px(p).y}`).join(' ')} fill="#d9d3cc" fillOpacity={0.6} />}
          {/* Ряди лісів: видно, з якого боку вони стоять. */}
          {plan.places.map((pl, n) => {
            const len = results[number(chain[n].id) - 1].length ?? chain[n].params.length!
            const [a, b] = [px(toWorld(pl, 0, 0)), px(toWorld(pl, len, FRAME_W))]
            return <rect key={chain[n].id} x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(a.x - b.x)} height={Math.abs(a.y - b.y)} fill="#4c86d9" fillOpacity={0.35} stroke="#4c86d9" />
          })}
          {chain.map((w, n) => {
            const [a, b] = [px(plan.points[n]), px(plan.points[n + 1])]
            const on = w.id === calc.activeWallId
            return (
              <g key={w.id} onClick={() => !drawing && dispatch({ type: 'select-wall', id: w.id })} className={cn(!drawing && 'cursor-pointer')} data-testid={`plan-wall-${number(w.id)}`}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={18} />
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={on ? '#0c0a09' : '#78716c'} strokeWidth={on ? 5 : 3} strokeLinecap="round" />
              </g>
            )
          })}
          <circle cx={px(start).x} cy={px(start).y} r={5} fill="#ffffff" stroke="#0c0a09" strokeWidth={2} />
          {ghost && <line x1={ghost.from.x} y1={ghost.from.y} x2={ghost.to.x} y2={ghost.to.y} stroke="#0c0a09" strokeWidth={3} strokeDasharray="6 5" />}
          {chain.map((w, n) => {
            const [a, b] = [px(plan.points[n]), px(plan.points[n + 1])]
            // Підпис з боку будівлі, щоб не закривав ліси.
            const out = toWorld({ x: 0, z: 0, turn: plan.places[n].turn }, 0, 1)
            const flat = w.dir! % 2 === 0
            return <Tag key={w.id} x={(a.x + b.x) / 2 - out.x * (flat ? 0 : 42)} y={(a.y + b.y) / 2 - out.z * 16} text={`${number(w.id)}: ${metres(w.params.length!)} м`} dark={w.id === calc.activeWallId} />
          })}
          {chain.length === 0 && <Tag x={px(start).x} y={px(start).y + 20} text="Початок" />}
          {ghost && <Tag x={(ghost.from.x + ghost.to.x) / 2} y={(ghost.from.y + ghost.to.y) / 2 - 16} text={`${typed && !next ? typed : metres(ghost.length)} м`} dark />}
        </svg>
        <div className="absolute right-2 top-2 flex gap-1">
          <Button variant="secondary" size="icon" className="size-7" aria-label="Наблизити" title="Наблизити" onClick={() => setZoom((z) => Math.min(6, z * 1.25))}>
            <Plus />
          </Button>
          <Button variant="secondary" size="icon" className="size-7" aria-label="Віддалити" title="Віддалити" onClick={() => setZoom((z) => Math.max(0.2, z * 0.8))}>
            <Minus />
          </Button>
          {onFull && (
            <Button variant="secondary" size="icon" className="size-7" aria-label="На весь екран" title="На весь екран" onClick={onFull}>
              <Maximize2 />
            </Button>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2 border-t border-border px-3 py-2">
        <p className="text-label text-muted-fg" data-testid="contour-status">
          {status}
          {plan.inner > 0 && `. Внутрішніх кутів: ${plan.inner}, там сусідні ряди заходять один на одного, комплектація цього не враховує`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {drawing ? (
            <Button variant="secondary" size="small" onClick={() => setDrawing(false)} data-testid="contour-done">
              Готово
            </Button>
          ) : (
            <Button variant="secondary" size="small" onClick={startDrawing} disabled={plan.closed} title={plan.closed ? 'Контур замкнений' : undefined} data-testid="contour-start">
              <Pencil />
              {waiting.length ? 'Поставити на план' : 'Домалювати стіну'}
            </Button>
          )}
          {drawing && !next && (
            <label className="flex items-center gap-1.5 text-label text-muted-fg">
              Висота нових стін, м
              <Input value={height} onChange={(e) => setHeight(e.target.value)} inputMode="decimal" className="h-7 w-14" aria-invalid={height !== '' && !heightOk} data-testid="contour-height" />
            </label>
          )}
          {!drawing && active && (
            <span className="flex items-center gap-1 text-label text-muted-fg">
              Стіна {number(active.id)} йде
              {ARROWS.map(({ dir, name, Icon }) => (
                <Button
                  key={dir}
                  variant="secondary"
                  size="icon"
                  className={cn('size-7', active.dir === dir && 'border-fg text-fg')}
                  aria-label={`Стіна ${number(active.id)} ${name}`}
                  aria-pressed={active.dir === dir}
                  title={blocked(dir) ? 'Ляже на сусідню стіну' : name}
                  disabled={blocked(dir)}
                  onClick={() => dispatch({ type: 'contour-place', id: active.id, dir })}
                >
                  <Icon />
                </Button>
              ))}
            </span>
          )}
          {chain.length > 0 && (
            <>
              <Button
                variant="secondary"
                size="small"
                title={chain[chain.length - 1].drawn ? 'Стіну намальовано на плані: вона зникне і з розрахунку' : 'Стіна лишиться в розрахунку'}
                onClick={() => {
                  dispatch({ type: 'contour-undo' })
                  setDrawing(true)
                }}
                data-testid="contour-undo"
              >
                <Undo2 />
                Прибрати останню
              </Button>
              <Button variant="secondary" size="small" onClick={() => dispatch({ type: 'contour-flip' })} data-testid="contour-flip">
                <FlipHorizontal2 />
                Ліси з іншого боку
              </Button>
            </>
          )}
        </div>
      </div>
    </>
  )
}

function Tag({ x, y, text, dark }: { x: number; y: number; text: string; dark?: boolean }) {
  const w = text.length * 7 + 12
  return (
    <g pointerEvents="none">
      <rect x={x - w / 2} y={y - 10} width={w} height={20} rx={4} fill={dark ? '#0c0a09' : '#ffffff'} fillOpacity={dark ? 1 : 0.92} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill={dark ? '#ffffff' : '#0c0a09'}>
        {text}
      </text>
    </g>
  )
}
