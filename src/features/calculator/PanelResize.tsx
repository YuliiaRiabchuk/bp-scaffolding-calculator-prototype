import { cn } from '@/lib/utils'
import { useState, type KeyboardEvent, type PointerEvent } from 'react'

const STEP = 16

/** Межі й ключ сховища: права панель контрагента і ліва колонка параметрів. */
export const PANELS = {
  right: { key: 'bp_calc_cp_width', min: 304, max: 480 },
  left: { key: 'bp_calc_params_width', min: 288, max: 420 },
} as const
type Side = keyof typeof PANELS

/** Ширина панелі; `null`, доки менеджер її не змінив. Зберігається в браузері, як у панелях CRM. */
export function usePanelWidth(side: Side = 'right') {
  const { key: KEY, min, max } = PANELS[side]
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)))
  const [width, set] = useState<number | null>(() => {
    const n = Number.parseInt(localStorage.getItem(KEY) ?? '', 10)
    return Number.isFinite(n) ? clamp(n) : null
  })
  const setWidth = (n: number) => {
    const w = clamp(n)
    set(w)
    localStorage.setItem(KEY, String(w))
  }
  return [width, setWidth] as const
}

/**
 * Хват на внутрішньому краї панелі, як `.resize-handle` у CRM: видно при наведенні, стрілки по 16 px.
 * Права панель тягнеться за лівий край, ліва колонка — за правий.
 */
export function PanelResize({ width, onChange, side = 'right' }: { width: number | null; onChange: (n: number) => void; side?: Side }) {
  const { min: PANEL_MIN, max: PANEL_MAX } = PANELS[side]
  const dir = side === 'right' ? -1 : 1
  const real = (el: Element) => el.parentElement!.getBoundingClientRect().width
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    const el = e.currentTarget
    const x0 = e.clientX
    const w0 = real(el)
    el.setPointerCapture(e.pointerId)
    const move = (m: globalThis.PointerEvent) => onChange(w0 + dir * (m.clientX - x0))
    const stop = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('lostpointercapture', stop)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('lostpointercapture', stop)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const w = real(e.currentTarget)
    const next = { ArrowLeft: w - dir * STEP, ArrowRight: w + dir * STEP, Home: PANEL_MIN, End: PANEL_MAX }[e.key]
    if (next == null) return
    e.preventDefault()
    onChange(next)
  }
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={side === 'right' ? 'Ширина панелі контрагента' : 'Ширина панелі параметрів'}
      aria-valuemin={PANEL_MIN}
      aria-valuemax={PANEL_MAX}
      aria-valuenow={width ?? PANEL_MIN}
      title="Потягніть, щоб змінити ширину"
      data-testid={side === 'right' ? 'cp-resize' : 'params-resize'}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      className={cn('group/resize absolute inset-y-0 z-10 w-2.5 cursor-col-resize touch-none outline-none', side === 'right' ? '-left-1' : '-right-1')}
    >
      <span
        aria-hidden
        className="absolute left-1 top-1/2 h-10 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-fg opacity-0 transition-[opacity,height] duration-150 group-hover/resize:h-12 group-hover/resize:opacity-100 group-focus-visible/resize:h-12 group-focus-visible/resize:opacity-100 group-active/resize:h-12 group-active/resize:opacity-100 motion-reduce:transition-none"
      />
    </div>
  )
}
