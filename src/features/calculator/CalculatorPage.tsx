import { useLab } from '@/lab/lab-state'
import { cn } from '@/lib/utils'
import type { SceneId } from '@/lab/scenes'
import { TooltipProvider } from '@/components/ui/tooltip'
import { buildScene } from '@/state/calc'
import { CalcProvider, useCalc } from '@/state/calc-context'
import { Variant0 } from './Variant0'
import { VariantA, VariantB, VariantC } from './VariantsABC'
import { VariantD } from './VariantD'
import { ScaffoldKindSelect } from './client'
import { CatalogPage, HeaderActions, KpDialog, SavedMark, SavedRegistry } from './chrome'

/**
 * Вкладка «Калькулятор». Сцена й варіант перезбирають стан з нуля
 * (`resetKey`), щоб варіанти порівнювались з однієї точки.
 */
export function CalculatorPage() {
  const { sceneId, resetKey } = useLab()
  return (
    <TooltipProvider delayDuration={300}>
      <CalcProvider key={resetKey} initial={buildScene(sceneId as SceneId)}>
        <Body />
      </CalcProvider>
    </TooltipProvider>
  )
}

function Body() {
  const { step } = useLab()
  const { view, setView } = useCalc()
  const c = step === 'C'
  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader />
      {view === 'catalog' ? (
        <CatalogPage onBack={() => setView('calc')} />
      ) : view === 'saved' && !c ? (
        <SavedRegistry onBack={() => setView('calc')} />
      ) : step === 'A' ? (
        <VariantA />
      ) : step === 'B' ? (
        <VariantB />
      ) : c ? (
        <VariantC />
      ) : step === 'D' ? (
        <VariantD />
      ) : (
        <Variant0 />
      )}
      <KpDialog />
    </div>
  )
}

function PageHeader() {
  const { step } = useLab()
  const { view } = useCalc()
  const inCalc = view === 'calc' || (view === 'saved' && step === 'C')
  return (
    <header className={cn('flex shrink-0 items-center gap-4 border-b border-border py-3', step === 'D' ? 'px-3' : 'px-5')}>
      <h1 className="shrink-0 text-headline font-semibold tracking-tight text-fg">Калькулятор</h1>
      <ScaffoldKindSelect />
      {inCalc && (
        <SavedMark />
      )}
      {inCalc && (
        <HeaderActions
          saved={step !== 'C'}
          kp={step === '0' || step === 'B' || step === 'D'}
          saveBtn={step !== 'C'}
        />
      )}
    </header>
  )
}
