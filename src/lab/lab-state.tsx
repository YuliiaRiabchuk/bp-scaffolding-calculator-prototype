import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { SCENE_BY_ID } from './scenes'
import { VARIANTS, type Role } from './variants'

/**
 * Стан перегляду: варіант, сцена, роль.
 *
 * Живе НАД компоновкою. Дзеркалиться в URL і localStorage; URL важливіший,
 * бо посилання, кинуте в чат, має відкрити рівно той кадр, який бачив
 * відправник.
 */
interface ViewState {
  sceneId: string
  step: string
  role: Role
}

interface LabState extends ViewState {
  /** Ключ стану даних: сцена і варіант перезбирають розрахунок з нуля. */
  resetKey: string
  resetScene: () => void
  setScene: (sceneId: string) => void
  setStep: (code: string) => void
  setRole: (role: Role) => void
  hidden: boolean
  setHidden: (v: boolean) => void
}

const LabContext = createContext<LabState | null>(null)

/** Суфікс змінено разом із стартовим варіантом: збережений раніше вибір не перекриває D. */
const STORAGE_KEY = 'bp-scaffold.lab.3d'
const START_VARIANT = 'D'

const isStep = (v: string | null): v is string => !!v && VARIANTS.some((x) => x.code === v)

/** URL — чужий ввід: невідомі значення мовчки відкидаються, а не ламають кадр. */
function readUrl(): Partial<ViewState> & { hidden?: boolean } {
  if (typeof window === 'undefined') return {}
  const q = new URLSearchParams(window.location.search)
  const out: Partial<ViewState> & { hidden?: boolean } = {}
  const scene = q.get('scene')
  if (scene && SCENE_BY_ID.has(scene)) out.sceneId = scene
  const step = q.get('v')
  if (isStep(step)) out.step = step
  const role = q.get('role')
  if (role === 'manager' || role === 'director') out.role = role
  if (q.get('lab') === 'off') out.hidden = true
  return out
}

function readStorage(): Partial<ViewState> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

export function LabProvider({ children }: { children: ReactNode }) {
  const url = readUrl()
  const stored = readStorage()
  const seedScene = SCENE_BY_ID.get(url.sceneId ?? stored.sceneId ?? '') ?? SCENE_BY_ID.get('view3d')!
  const [view, setView] = useState<ViewState>({
    sceneId: seedScene.id,
    step: url.step ?? (isStep(stored.step ?? null) ? stored.step! : START_VARIANT),
    role: url.role ?? stored.role ?? 'manager',
  })
  const [hidden, setHidden] = useState(Boolean(url.hidden))
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const q = new URLSearchParams(window.location.search)
    q.set('v', view.step)
    q.set('scene', view.sceneId)
    q.set('role', view.role)
    if (hidden) q.set('lab', 'off')
    else q.delete('lab')
    window.history.replaceState(null, '', `${window.location.pathname}?${q}`)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(view))
    } catch {
      /* сховище недоступне — посилання все одно працює */
    }
  }, [view, hidden])

  // Ctrl+. ховає віджет цілком: у кадри для бізнесу він не потрапляє.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === '.') {
        e.preventDefault()
        setHidden((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const setScene = useCallback((sceneId: string) => {
    const s = SCENE_BY_ID.get(sceneId)
    if (!s) return
    setView((v) => ({ ...v, sceneId, role: s.role ?? v.role }))
  }, [])

  const value = useMemo<LabState>(
    () => ({
      ...view,
      resetKey: `${view.sceneId}|${view.step}|${nonce}`,
      resetScene: () => setNonce((n) => n + 1),
      setScene,
      setStep: (step) => setView((v) => ({ ...v, step })),
      setRole: (role) => setView((v) => ({ ...v, role })),
      hidden,
      setHidden,
    }),
    [view, nonce, setScene, hidden],
  )

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>
}

export function useLab(): LabState {
  const ctx = useContext(LabContext)
  if (!ctx) throw new Error('useLab must be used inside LabProvider')
  return ctx
}
