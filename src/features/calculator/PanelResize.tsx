import { useState, type KeyboardEvent, type PointerEvent } from 'react'

const KEY = 'bp_calc_cp_width'
export const PANEL_MIN = 304
export const PANEL_MAX = 480
const STEP = 16
const clamp = (n: number) => Math.min(PANEL_MAX, Math.max(PANEL_MIN, Math.round(n)))

/** Ширина правої панелі; `null`, доки менеджер її не змінив. Зберігається в браузері, як у панелях CRM. */
export function usePanelWidth() {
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

/** Хват на лівому краї панелі, як `.resize-handle` у CRM: видно при наведенні, стрілки по 16 px. */
export function PanelResize({ width, onChange }: { width: number | null; onChange: (n: number) => void }) {
  const real = (el: Element) => el.parentElement!.getBoundingClientRect().width
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    const el = e.currentTarget
    const x0 = e.clientX
    const w0 = real(el)
    el.setPointerCapture(e.pointerId)
    const move = (m: globalThis.PointerEvent) => onChange(w0 + x0 - m.clientX)
    const stop = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('lostpointercapture', stop)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('lostpointercapture', stop)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const w = real(e.currentTarget)
    const next = { ArrowLeft: w + STEP, ArrowRight: w - STEP, Home: PANEL_MIN, End: PANEL_MAX }[e.key]
    if (next == null) return
    e.preventDefault()
    onChange(next)
  }
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Ширина панелі контрагента"
      aria-valuemin={PANEL_MIN}
      aria-valuemax={PANEL_MAX}
      aria-valuenow={width ?? PANEL_MIN}
      title="Потягніть, щоб змінити ширину"
      data-testid="cp-resize"
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      className="group/resize absolute inset-y-0 -left-1 z-10 w-2.5 cursor-col-resize touch-none outline-none"
    >
      <span
        aria-hidden
        className="absolute left-1 top-1/2 h-10 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-fg opacity-0 transition-[opacity,height] duration-150 group-hover/resize:h-12 group-hover/resize:opacity-100 group-focus-visible/resize:h-12 group-focus-visible/resize:opacity-100 group-active/resize:h-12 group-active/resize:opacity-100 motion-reduce:transition-none"
      />
    </div>
  )
}
