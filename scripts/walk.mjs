/**
 * Прогін калькулятора лісів: 10 сцен §5 брифу × варіанти, 1366×768.
 *
 * Сцена відкривається з URL (`?scene=…&v=…`), драйвер варіанта знає, куди
 * клікати. Результат перевіряється за текстом на екрані.
 *
 * Виміри §6 брифу:
 *  - кліки й клавіші від порожньої вкладки до суми оренди 10 × 57, 2 рівні;
 *  - кліки до перемикання округлення 38 → 36 м (сцена 2);
 *  - чи видно оренду й заставу без прокрутки після правки складу
 *    (сцени 4 і 10);
 *  - кліки від списку збережених до прев'ю КП (сцени 7–8).
 * Плюс: горизонтальний скрол на 1366×768.
 *
 * Запуск (при `npm run dev`):
 *   node scripts/walk.mjs [--variants 0,A,B,C] [--url …] [--md docs/measures.md]
 */
import puppeteer from 'puppeteer-core'
import { writeFileSync } from 'node:fs'

const argOf = (flag, fallback) => {
  const i = process.argv.indexOf(flag)
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}
const BASE = argOf('--url', 'http://localhost:5173/')
const CHROME = argOf(
  '--chrome',
  process.env.CHROME_PATH ??
    (process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : process.platform === 'win32'
        ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
        : '/usr/bin/google-chrome'),
)
const VARIANTS = argOf('--variants', '0,A,B,C,D').split(',')
const MD = argOf('--md', null)
const W = 1366
const H = 768
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', defaultViewport: { width: W, height: H } })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

const open = async (v, scene, role = 'manager') => {
  await page.goto(`${BASE}?${new URLSearchParams({ v, scene, role, lab: 'off' })}`, { waitUntil: 'networkidle0' })
  await sleep(150)
}
/** Текст з нерозривними пробілами, зведеними до звичайних (Intl uk-UA ставить U+00A0). */
const text = (sel) => page.$eval(sel, (el) => el.textContent.replace(/\s+/g, ' ').trim()).catch(() => null)
const exists = async (sel) => (await page.$(sel)) != null
const click = async (sel) => {
  await page.click(sel)
  await sleep(120)
}
const setQty = async (el, value) => {
  const sel = `[data-element="${el}"] input`
  await page.click(sel, { clickCount: 3 })
  await page.keyboard.type(String(value))
  await sleep(120)
}
/** Варіант D: розгорнути «Усі суми» й рахувати без ПДВ, як у решті варіантів. */
const prepD = async () => {
  if (await exists('[data-testid="sum-more"][aria-expanded="false"]')) await click('[data-testid="sum-more"]')
  if (await exists('[data-testid="calc-novat"][aria-pressed="false"], [data-testid="calc-novat"][aria-checked="false"]')) await click('[data-testid="calc-novat"]')
}
/** Обидва числа видно у вікні без прокрутки сторінки. */
const visible = async () => {
  await prepD()
  return visibleNow()
}
const visibleNow = () =>
  page.evaluate((h) => {
    const ok = (sel) => {
      const el = document.querySelector(sel)
      if (!el) return false
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.top >= 0 && r.bottom <= h
    }
    return ok('[data-testid="rent-month"]') && ok('[data-testid="deposit"]')
  }, H)
const hscroll = () =>
  page.evaluate(() => {
    if (document.documentElement.scrollWidth > window.innerWidth) return true
    return [...document.querySelectorAll('main *')].some((el) => {
      const s = getComputedStyle(el)
      return (s.overflowX === 'auto' || s.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1
    })
  })

/* ─── Драйвери: де у варіанті що лежить ────────────────────────────── */

const ROUND_CLICKS = {
  '0': ['[data-testid="length-down"]'],
  A: ['[data-testid="length-round"]', '[data-testid="length-down"]'],
  B: ['[data-testid="step-2"]', '[data-testid="length-down"]'],
  C: ['[data-testid="length-down"]'],
  D: ['[data-testid="length-down"]'],
}
const BEFORE_EDIT = { B: ['[data-testid="step-3"]', '[data-testid="edit-kit"]'] }

/* ─── Сцени ────────────────────────────────────────────────────────── */

const RENT = (s) => async () => {
  await prepD()
  return (await text('[data-testid="rent-month"]')) === s
}

const SCENES = [
  ['1', 'control', async () => (await RENT('17 580 грн')()) && (await text('[data-testid="deposit"]')) === '17 100 грн'],
  [
    '2',
    'rounding',
    async (v) => {
      if (!(await RENT('12 184 грн')())) return false
      for (const s of ROUND_CLICKS[v]) await click(s)
      return RENT('11 286 грн')()
    },
  ],
  ['3', 'nojacks', RENT('16 731 грн')],
  [
    '4',
    'manual',
    async (v) => {
      for (const s of BEFORE_EDIT[v] ?? []) await click(s)
      await setQty('jack', 0)
      await setQty('diagonal', 68)
      // (158 219 − 40 × 191 + 20 × 241) / 9 = 17 267
      if (!(await RENT('17 267 грн')())) return false
      await click('[data-element="jack"] button[aria-label^="Повернути"]')
      return RENT('18 115 грн')()
    },
  ],
  [
    '5',
    'levels',
    async (v) => {
      for (const s of v === 'B' ? ['[data-testid="step-3"]'] : []) await click(s)
      const deck = await page.$eval('[data-element="deck"] td:nth-child(2)', (td) => td.querySelector('input')?.value ?? td.textContent.trim())
      return deck === '12'
    },
  ],
  [
    '6',
    'errors',
    async () => {
      if (!(await exists('[data-testid="levels-error"]'))) return false
      const [, w2] = await page.$$('[aria-label="Стіни"] [role="radio"]')
      await w2.click()
      await sleep(150)
      return exists('[data-testid="passport-warning"]')
    },
  ],
  [
    '7',
    'saved',
    async (v) => {
      await click('[data-testid="saved-row"]')
      if (!(await exists('[data-testid="stale-prices"]'))) return false
      await click('[data-testid="reprice"]')
      return RENT('17 580 грн')()
    },
  ],
  [
    '8',
    'kp',
    async () => {
      const rows = (await page.$$('[data-testid="kp-row"]')).length
      const vat = await text('[data-testid="kp-rent-total"]')
      await click('[data-testid="kp-novat"]')
      const novat = await text('[data-testid="kp-rent-total"]')
      return rows === 2 && vat !== novat
    },
  ],
  [
    '9',
    'catalog',
    async (v) => {
      await page.click('[data-catalog="horizontal"] input', { clickCount: 3 })
      await page.keyboard.type('200')
      await sleep(100)
      await click('button:has(svg.lucide-arrow-left)')
      // Р-00163 збережено за поточними цінами: після нової ціни горизонталі
      // він має показати «ціни змінились».
      if (v !== 'C') await click('[data-testid="open-saved"]')
      const rows = await page.$$('[data-testid="saved-row"]')
      await rows[2].click()
      await sleep(150)
      if (!(await exists('[data-testid="stale-prices"]'))) return false
      // Менеджер бачить довідник лише для читання.
      await open(v, 'catalog', 'manager')
      return (await page.$$('[data-catalog] input')).length === 0
    },
    'director',
  ],
  ['10', 'edge-big', async () => (await RENT('91 997 грн')()) && !(await hscroll())],
]

/* ─── Прогін ───────────────────────────────────────────────────────── */

const results = []
for (const v of VARIANTS) {
  const row = { v, scenes: {}, m: {} }

  for (const [n, id, check, role] of SCENES) {
    await open(v, id, role)
    let ok = false
    try {
      ok = await check(v)
    } catch (e) {
      ok = false
      errors.push(`${v}/${n}: ${e.message}`)
    }
    row.scenes[n] = ok
  }

  // Вимір 1: порожня вкладка → оренда 10 × 57, 2 рівні.
  await open(v, 'blank')
  let clicks = 0
  let keys = 0
  await click('[data-testid="height"]')
  clicks++
  await page.keyboard.type('10')
  keys += 2
  await page.keyboard.press('Tab')
  keys++
  // Tab до поля довжини: по дорозі можуть бути перемикачі округлення.
  for (let i = 0; i < 6 && !(await page.evaluate(() => document.activeElement?.dataset.testid === 'length')); i++) {
    await page.keyboard.press('Tab')
    keys++
  }
  await page.keyboard.type('57')
  keys += 2
  for (let i = 0; i < 8 && !(await page.evaluate(() => document.activeElement?.dataset.testid === 'levels')); i++) {
    await page.keyboard.press('Tab')
    keys++
  }
  await page.keyboard.press('Backspace')
  await page.keyboard.type('2')
  keys += 2
  await sleep(150)
  row.m.toRent = (await RENT('17 580 грн')()) ? `${clicks} + ${keys}` : '—'

  // Вимір 2: кліки до перемикання округлення.
  row.m.round = ROUND_CLICKS[v].length

  // Вимір 3: оренда й застава видно без прокрутки після правки (сцени 4, 10).
  await open(v, 'manual')
  for (const s of BEFORE_EDIT[v] ?? []) await click(s)
  await setQty('jack', 0)
  const v4 = await visible()
  await open(v, 'edge-big')
  for (const s of BEFORE_EDIT[v] ?? []) await click(s)
  await page.$eval('[data-element="anchor"] input', (el) => el.scrollIntoView({ block: 'center' })).catch(() => {})
  await setQty('anchor', 0)
  const v10 = await visible()
  row.m.visible = v4 && v10 ? 'так' : `ні (${v4 ? '' : 'сц. 4'}${!v4 && !v10 ? ', ' : ''}${v10 ? '' : 'сц. 10'})`

  // Вимір 4: від списку збережених до прев'ю КП.
  await open(v, 'saved')
  await click('[data-testid="saved-row"]')
  await click('[data-testid="kp-open"]')
  row.m.toKp = (await exists('[data-testid="kp-sheet"]')) ? 2 : '—'

  // Горизонтальний скрол по сценах 1 і 6.
  let hs = false
  for (const id of ['control', 'errors', 'saved']) {
    await open(v, id)
    hs ||= await hscroll()
  }
  row.m.hscroll = hs ? 'є' : 'немає'

  results.push(row)
  console.log(v, JSON.stringify(row))
}
await browser.close()

if (errors.length) console.log('Помилки:', errors)

if (MD) {
  const sceneNs = SCENES.map((s) => s[0])
  const lines = [
    '# Виміри',
    '',
    `Прогін \`scripts/walk.mjs\`, 1366×768, ${new Date().toISOString().slice(0, 10)}. Перевірки сцен — за текстом на екрані (суми, рядки КП, помилки), не за картинкою.`,
    '',
    '| Вимір | ' + results.map((r) => r.v).join(' | ') + ' |',
    '|---|' + results.map(() => '---|').join(''),
    '| Від порожньої вкладки до оренди 10 × 57, 2 рівні (кліки + клавіші) | ' + results.map((r) => r.m.toRent).join(' | ') + ' |',
    '| Кліки до перемикання округлення 38 → 36 м | ' + results.map((r) => r.m.round).join(' | ') + ' |',
    '| Оренда й застава без прокрутки після правки складу | ' + results.map((r) => r.m.visible).join(' | ') + ' |',
    '| Кліки від списку збережених до прев’ю КП | ' + results.map((r) => r.m.toKp).join(' | ') + ' |',
    '| Кліки до правки кількості в складі | ' + results.map((r) => 1 + (BEFORE_EDIT[r.v]?.length ?? 0)).join(' | ') + ' |',
    '| Кліки з відкритого розрахунку до іншого збереженого | ' + results.map((r) => (r.v === 'C' ? 1 : 2)).join(' | ') + ' |',
    '| Горизонтальний скрол | ' + results.map((r) => r.m.hscroll).join(' | ') + ' |',
    '',
    'Введення розміру однакове в усіх варіантах: поля йдуть у тому самому порядку, Tab між ними. Різниця між варіантами — в округленні (A ховає його в поповер, B виносить на окремий крок), у правці складу (B вимагає «Редагувати склад») і в поверненні до збережених (C тримає список завжди на екрані). Для B округлення й правку виміряно від кроку «Склад»: сцена відкриває B одразу на потрібному кроці, але менеджер, що йде по кроках, робить на клік більше.',
    '',
    '## Сцени',
    '',
    '| Сцена | ' + results.map((r) => r.v).join(' | ') + ' |',
    '|---|' + results.map(() => '---|').join(''),
    ...sceneNs.map((n) => `| ${n} | ` + results.map((r) => (r.scenes[n] ? 'так' : '**ні**')).join(' | ') + ' |'),
    '',
  ]
  writeFileSync(MD, lines.join('\n'))
  console.log('→', MD)
}
