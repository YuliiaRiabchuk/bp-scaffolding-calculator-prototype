import { formatAmount, formatMoney } from './money'

/** Гроші цілими гривнями (questions.md, Б4): `31 305 ₴`. */
export const money = (n: number) => formatMoney(Math.round(n))
/** Число без валюти, цілим. */
export const amount = (n: number) => formatAmount(Math.round(n))
/** Вага цілими кілограмами. */
export const kg = (n: number) => `${formatAmount(Math.round(n))} кг`
/** Ставка за м² за добу — два знаки, інакше вона стає 1 або 2. */
export const rate = (n: number) =>
  `${new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} грн`
export const m2 = (n: number) => `${formatAmount(n)} м²`

/** Ввід числа: кома або крапка, порожньо — null. */
export function parseNum(s: string): number | null {
  const t = s.replace(/\s/g, '').replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}
