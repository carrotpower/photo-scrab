// Drive the running dev server with headless Chromium: create an album from the
// sample photos, take screenshots into tmp/shots/. Usage: node scripts/ui-check.mjs [baseUrl]
import { chromium } from 'playwright'
import { mkdirSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

const base = process.argv[2] ?? 'http://localhost:5199/'
const shots = 'tmp/shots'
mkdirSync(shots, { recursive: true })

const browser = await chromium.launch()
const errors = []
const context = await browser.newContext({ viewport: { width: 1280, height: 860 } })
const page = await context.newPage()
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`)
})

await page.goto(base)
await page.waitForSelector('h1')
await page.screenshot({ path: `${shots}/01-empty.png`, fullPage: true })

await page.getByRole('button', { name: '새 앨범' }).first().click()
await page.getByPlaceholder('비워 두면 손으로 쓸 수 있어요').fill('경주 여행')
const files = readdirSync('tmp/samples').map((f) => resolve('tmp/samples', f))
await page.locator('input[type=file]').setInputFiles(files)
await page.screenshot({ path: `${shots}/02-new-album.png` })
await page.getByRole('button', { name: '앨범 만들기' }).click()
await page.waitForURL(/#\/album\//, { timeout: 60_000 })
await page.waitForTimeout(800)
await page.screenshot({ path: `${shots}/03-editor.png`, fullPage: true })

await page.goto(base)
await page.waitForSelector('article')
await page.waitForTimeout(500)
await page.screenshot({ path: `${shots}/04-list.png`, fullPage: true })

// Phone-sized pass (same browser context so IndexedDB is shared)
const phone = await context.newPage()
await phone.setViewportSize({ width: 390, height: 844 })
phone.on('pageerror', (e) => errors.push(`phone pageerror: ${e.message}`))
await phone.goto(base)
await phone.waitForSelector('article')
await phone.waitForTimeout(500)
await phone.screenshot({ path: `${shots}/05-list-phone.png`, fullPage: true })
const link = await phone.locator('article a').first().getAttribute('href')
await phone.goto(base + link.replace(/^\//, ''))
await phone.waitForTimeout(800)
await phone.screenshot({ path: `${shots}/06-editor-phone.png`, fullPage: true })

await browser.close()
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors')
console.log(`screenshots in ${shots}`)
