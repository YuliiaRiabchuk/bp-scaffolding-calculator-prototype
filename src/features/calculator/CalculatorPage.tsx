import { useLab } from '@/lab/lab-state'
import type { SceneId } from '@/lab/scenes'
import { Input } from '@/components/ui/input'
import { TooltipProvider } from '@/components/ui/tooltip'
import { buildScene } from '@/state/calc'
import { CalcProvider, useCalc } from '@/state/calc-context'
import { Variant0 } from './Variant0'
import { VariantA, VariantB, VariantC } from './VariantsABC'
import { CatalogPage, HeaderActions, KpDialog, SavedMark, SavedRegistry } from './chrome'

/**
 * Вкладка «Калькулятор лісів». Сцена й варіант перезбирають стан з нуля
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
      ) : (
        <Variant0 />
      )}
      <KpDialog />
    </div>
  )
}

function PageHeader() {
  const { step } = useLab()
  const { calc, dispatch, view } = useCalc()
  const inCalc = view === 'calc' || (view === 'saved' && step === 'C')
  return (
    <header className="flex shrink-0 items-center gap-4 border-b border-border px-5 py-3">
      <h1 className="shrink-0 text-headline font-semibold tracking-tight text-fg">Калькулятор лісів</h1>
      <span className="shrink-0 text-body text-muted-fg">Рамні</span>
      {inCalc && (
        <>
          <Input
            aria-label="Клієнт / об'єкт"
            placeholder="Клієнт / об'єкт"
            title="Пропозиція: поле для пошуку збереженого розрахунку"
            value={calc.client}
            onChange={(e) => dispatch({ type: 'client', value: e.target.value })}
            className="h-8 min-w-0 max-w-[24rem] flex-1"
            data-testid="client"
          />
          <SavedMark />
        </>
      )}
      {inCalc && (
        <HeaderActions
          saved={step !== 'C'}
          kp={step === '0' || step === 'B'}
          saveBtn={step !== 'C'}
        />
      )}
    </header>
  )
}
