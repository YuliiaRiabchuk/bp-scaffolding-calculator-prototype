import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { m2, money, rate } from '@/lib/format'
import { days, forDays } from '@/lib/plural'
import { Button } from '@/components/ui/button'
import { DAYS_IN_MONTH, rentForTerm } from '@/domain/scaffold'
import { deliveryCost } from '@/state/calc'
import { useCalc } from '@/state/calc-context'
import { DepositField } from './money-fields'
import { useVatFactor } from './vat'

/**
 * Смуга сум варіанта D: доба, вибраний строк, застава, доставка, ціна за м² і площа.
 * «Усі суми» розгортає під нею таблицю строків, суми по стінах і продаж комплекту.
 * Перемикач ПДВ у картці «Об'єкт» діє на оренду й продаж. Стилі `sumbar` — у спільному CSS.
 */
export function Summary() {
  const { calc, results, total: t } = useCalc()
  const [more, setMore] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const many = calc.walls.length > 1
  const k = useVatFactor()
  const term = calc.termDays
  const x = (n: number | undefined) => (n == null ? undefined : n * k)
  const termSum = x(t ? rentForTerm(t.purchase, calc.prices.paybackMonths, term) : undefined)

  // Розгорнуті суми гортають колонку: коліщатко над схемою тоді гортає її, а не масштабує схему.
  useEffect(() => {
    const column = box.current?.parentElement
    if (!more || !column) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey && e.target instanceof HTMLCanvasElement) e.stopPropagation()
    }
    column.addEventListener('wheel', onWheel, { capture: true, passive: true })
    return () => column.removeEventListener('wheel', onWheel, { capture: true })
  }, [more])

  // `term` — строк, як його вибирають (місяць = 30), `days` — дільник для ціни за м² / добу, як у таблиці.
  const fixed = [
    { name: 'Доба', sum: x(t?.rentDay), term: 1, days: 1, testId: 'rent-day-row' },
    { name: 'Місяць', sum: x(t?.rentMonth), term: 30, days: DAYS_IN_MONTH, testId: 'rent-month' },
    { name: '2 місяці', sum: x(t?.rent2Months), term: 60, days: DAYS_IN_MONTH * 2, testId: 'rent-2' },
    { name: '3 місяці', sum: x(t?.rent3Months), term: 90, days: DAYS_IN_MONTH * 3, testId: 'rent-3' },
  ]
  const rows = fixed.some((r) => r.term === term)
    ? fixed
    : [...fixed, { name: days(term), sum: termSum, term, days: term, testId: 'rent-term-row' }].sort((a, b) => a.term - b.term)

  const { on, out, back } = calc.delivery
  const deliveryLabel = out.on === back.on ? 'Доставка й вивіз' : out.on ? 'Доставка' : 'Вивіз'
  const stat = (label: string, value: string, testId?: string) => (
    <div>
      <div className="whitespace-nowrap text-label text-muted-fg">{label}</div>
      <div className="flex h-7 items-center whitespace-nowrap text-title font-semibold tabular-nums" data-testid={testId}>
        {value}
      </div>
    </div>
  )
  const th = 'border-b border-border pb-1.5 text-mono font-semibold uppercase tracking-wide text-muted-fg whitespace-nowrap'
  const popTitle = 'pop-h text-mono font-semibold uppercase text-muted-fg'
  return (
    <div
      ref={box}
      role="group"
      aria-label={`Оренда за строком${many ? ', усі стіни' : ''}`}
      className={cn('sumbar shrink-0 rounded-lg border border-border bg-card', more && 'sumbar-open')}
      data-testid="totals"
    >
      <div className="sumbar-row">
        <div className={cn('sumbar-items', on && 'has-del')}>
          {stat('Оренда за добу', t ? money(t.rentDay * k) : '—', 'rent-day')}
          {term !== 1 && stat(`${many ? 'За' : 'Оренда за'} ${forDays(term)}${many ? ', усі стіни' : ''}`, termSum != null ? money(termSum) : '—', 'rent-term')}
          <DepositField />
          {on && stat(deliveryLabel, money(deliveryCost(calc.delivery)), 'delivery-total')}
          <div className="sumbar-area">{stat('За м² / добу', t && t.area > 0 ? rate((t.rentDay * k) / t.area) : '—', 'rate-m2-day')}</div>
          <div className="sumbar-area">{stat('Площа', t ? m2(t.area) : '—')}</div>
        </div>
        <Button
          variant="ghost"
          size="small"
          aria-expanded={more}
          aria-label={more ? 'Згорнути суми' : 'Усі суми'}
          onClick={() => setMore((v) => !v)}
          className="-mr-1.5 h-[26px] shrink-0 px-1.5 text-muted-fg"
          data-testid="sum-more"
        >
          <span className="sumbar-btn">{more ? 'Згорнути' : 'Усі суми'}</span>
          <ChevronDown className={cn('transition-transform duration-200 motion-reduce:transition-none', more && 'rotate-180')} />
        </Button>
      </div>
      {more && (
        <div className="sumbar-pop" data-testid="sum-pop">
          <table className="w-full border-separate border-spacing-0 self-start text-body tabular-nums" data-testid="rent-terms">
            <thead>
              <tr>
                <th className={cn(th, 'text-left')}>Строк</th>
                <th className={cn(th, 'pl-2.5 text-right')}>За строк</th>
                <th className={cn(th, 'pl-2.5 text-right')}>м² / добу</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const main = r.term === term
                const cell = cn('whitespace-nowrap py-1.5', i < rows.length - 1 && 'border-b border-border')
                return (
                  <tr key={r.term} className={cn(main && 'font-semibold')} aria-current={main || undefined}>
                    <th scope="row" className={cn(cell, 'text-left', !main && 'font-normal')}>
                      {r.name}
                    </th>
                    <td className={cn(cell, 'pl-2.5 text-right')} data-testid={r.testId}>
                      {r.sum != null ? money(r.sum) : '—'}
                    </td>
                    <td className={cn(cell, 'pl-2.5 text-right', !main && 'text-muted-fg')}>{r.sum != null && t && t.area > 0 ? rate(r.sum / t.area / r.days) : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <div className="pop-side">
            {many && (
              <section>
                <h3 className={popTitle}>По стінах за {forDays(term)}</h3>
                {calc.walls.map((w, i) => {
                  const r = results[i]
                  return (
                    <div key={w.id} className="pop-kv text-body">
                      <span className={w.id === calc.activeWallId ? 'text-fg' : 'text-muted-fg'}>
                        Стіна {i + 1}
                        {r.height != null && r.length != null ? ` · ${r.height} × ${r.length} м` : ''}
                      </span>
                      {r.levelsError ? (
                        <span className="text-danger-fg">забагато рівнів</span>
                      ) : (
                        <span className="tabular-nums">{r.totals ? money(rentForTerm(r.totals.purchase, calc.prices.paybackMonths, term) * k) : '—'}</span>
                      )}
                    </div>
                  )
                })}
              </section>
            )}
            <section>
              <h3 className={popTitle}>Комплект</h3>
              <div className="pop-kv text-body">
                <span className="text-muted-fg">Продаж</span>
                <span className="tabular-nums">{t ? money(t.sale * k) : '—'}</span>
              </div>
              <div className="pop-kv text-body">
                <span className="text-muted-fg">Площа</span>
                <span className="tabular-nums">{t ? m2(t.area) : '—'}</span>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  )
}
