/**
 * Кадри для README і для бізнесу: 1366×768, віджет «Кадри» захований
 * (`lab=off` — те саме, що Ctrl+.). Один кадр на варіант плюс сцени, де
 * варіанти розходяться найбільше.
 *
 * Запуск (при `npm run dev`):
 *   node scripts/frames.mjs [--url …] [--chrome …]
 */
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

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
const OUT = argOf('--out', 'shots/readme')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** [файл, варіант, сцена, дія перед кадром, роль] */
const setQty = (el, v) => async (p) => {
  const sel = `[data-element="${el}"] input`
  await p.click(sel, { clickCount: 3 })
  await p.type(sel, String(v))
}
const ONLY = argOf('--variants', '0,A,B,C,D').split(',')
const PER_VARIANT = (v) => [
  [`${v}-1-control`, v, 'control'],
  [`${v}-2-rounding`, v, 'rounding'],
  [`${v}-3-nojacks`, v, 'nojacks'],
  [
    `${v}-4-manual`,
    v,
    'manual',
    async (p) => {
      if (v === 'B') await p.click('[data-testid="edit-kit"]')
      await sleep(100)
      await setQty('jack', 0)(p)
      await setQty('diagonal', 68)(p)
    },
  ],
  [`${v}-6-errors`, v, 'errors'],
  [`${v}-7-saved`, v, 'saved'],
  [`${v}-7-opened`, v, 'saved', async (p) => p.click('[data-testid="saved-row"]')],
  [`${v}-8-kp`, v, 'kp'],
  [`${v}-10-big`, v, 'edge-big'],
]
const FRAMES = [
  ...ONLY.flatMap(PER_VARIANT),
  ['D-12-chat', 'D', 'control', async (p) => p.click('[data-testid="cp-write"]')],
  [
    'D-13-comment',
    'D',
    'control',
    async (p) => {
      await p.type('[data-testid="comment-input"]', 'КП на 2 місяці, чекають до п’ятниці')
      await p.click('[data-testid="comment-send"]')
      await sleep(150)
      await p.$eval('[data-testid="comment-input"]', (el) => el.scrollIntoView({ block: 'end' }))
    },
  ],
  ['11-client-picker', '0', 'blank', async (p) => p.click('[data-testid="client"]')],
  [
    '11-client-create',
    '0',
    'blank',
    async (p) => {
      await p.click('[data-testid="client"]')
      await sleep(150)
      await p.type('[data-testid="cp-search"]', 'Мельничук Олег')
      await sleep(100)
      await p.click('[data-testid="cp-create-fl"]')
    },
  ],
  ['9-catalog-director', '0', 'catalog', null, 'director'],
  ['9-catalog-manager', '0', 'catalog', null, 'manager'],
]

mkdirSync(OUT, { recursive: true })
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', defaultViewport: { width: 1366, height: 768 } })
const page = await browser.newPage()
for (const [name, v, scene, act, role] of FRAMES) {
  await page.goto(`${BASE}?${new URLSearchParams({ v, scene, lab: 'off', role: role ?? 'manager' })}`, { waitUntil: 'networkidle0' })
  await sleep(300)
  if (act) {
    await act(page)
    await sleep(400)
  }
  await page.screenshot({ path: `${OUT}/${name}.png` })
  console.log(`${OUT}/${name}.png`)
}
await browser.close()
