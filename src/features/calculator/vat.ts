import { vatFactor } from '@/domain/scaffold'
import { useLab } from '@/lab/lab-state'
import { useCalc } from '@/state/calc-context'

/**
 * Множник оренди й продажу на екрані розрахунку. Перемикач ПДВ на екрані є
 * тільки у варіанті D; решта варіантів показує суми таблиці, тобто з ПДВ.
 */
export function useVatFactor(): number {
  const { step } = useLab()
  const { calc } = useCalc()
  return step === 'D' ? vatFactor(calc.vat) : 1
}
