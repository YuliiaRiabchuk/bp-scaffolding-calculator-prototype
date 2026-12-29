import { cn } from '@/lib/utils'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { useCalc } from '@/state/calc-context'
import { CARD, CardHeader } from './CardHeader'
import { NumberField } from './parts'

const QUICK = [
  { days: 1, label: 'Доба', tariff: 'Доба' },
  { days: 30, label: 'Місяць', tariff: 'Місяць' },
  { days: 60, label: '2 міс.', tariff: '2 місяці' },
  { days: 90, label: '3 міс.', tariff: '3 місяці' },
]

/** Строк оренди: будь-яка кількість днів або швидкий вибір. Той самий строк іде в КП. */
export function TermCard() {
  const { calc, dispatch } = useCalc()
  const { termDays } = calc
  const months = Math.min(3, Math.floor(termDays / 30))
  return (
    <section className={cn(CARD, 'shrink-0')} data-testid="term-card">
      <CardHeader title="Строк оренди" />
      <div className="flex flex-col gap-2 px-3 pb-3 pt-1">
        <NumberField
          label="Кількість днів"
          value={termDays}
          live
          testId="term-days"
          onCommit={(v) => v != null && v >= 1 && dispatch({ type: 'term', value: Math.round(v) })}
        />
        <SegmentedControl<string>
          size="sm"
          fullWidth
          ariaLabel="Швидкий вибір строку"
          value={QUICK.some((q) => q.days === termDays) ? String(termDays) : ''}
          onChange={(v) => v && dispatch({ type: 'term', value: Number(v) })}
          options={QUICK.map((q) => ({ value: String(q.days), label: q.label, testId: `term-${q.days}` }))}
        />
        <p className="text-label text-muted-fg" data-testid="term-hint">
          {months ? `Тариф «${QUICK[months].tariff}»: −${Math.round((months / (calc.prices.paybackMonths + months)) * 100)} % до добового` : 'Добовий тариф, знижка від 30 діб'}
        </p>
      </div>
    </section>
  )
}
