// Drive the running dev server with headless Chromium: create an album from the
// sample photos, take screenshots into tmp/shots/. Usage: node scripts/ui-check.mjs [baseUrl]
import { chromium } from 'playwright'
import { mkdirSync, readdirSync, statSync } from 'node:fs'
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
await page.locator('input[type=file][multiple]').setInputFiles(files)
await page.screenshot({ path: `${shots}/02-new-album.png` })
await page.getByRole('button', { name: '앨범 만들기' }).click()
await page.waitForURL(/#\/album\//, { timeout: 60_000 })
await page.waitForTimeout(800)
await page.screenshot({ path: `${shots}/03-editor.png`, fullPage: true })

// Photo edit dialog: comment + overflow gate
await page.getByRole('button', { name: /^1번 사진/ }).click()
const textarea = page.getByPlaceholder('비워 두면 손으로 쓸 수 있어요').last()
await textarea.fill('첨성대 앞에서 아이와 함께')
await page.waitForTimeout(300)
await page.screenshot({ path: `${shots}/03b-photo-dialog.png` })
await textarea.pressSequentially('가'.repeat(120))
await page.waitForTimeout(300)
const fullMsg = await page.getByText('칸이 가득 찼어요').count()
console.log(`comment gate shown: ${fullMsg > 0}`)
await page.getByRole('button', { name: '완료' }).click()
await page.waitForTimeout(400)
await page.locator('svg[role=img]').first().screenshot({ path: `${shots}/03c-page-with-comment.png` })

// Add photos via the top bar, then re-sort by time
await page.locator('input[type=file]').last().setInputFiles([resolve('tmp/samples', '03-portrait.jpg')])
await page.waitForTimeout(1500)
await page.getByRole('button', { name: '더 보기' }).click()
await page.getByRole('menuitem', { name: '시간순으로 정렬' }).click()
await page.waitForTimeout(500)
const strip = await page.locator('ol[aria-label="사진 순서"] li').count()
console.log(`strip items after add: ${strip}`)

// PDF 저장 → real download
const [pdfDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 60_000 }),
  page.getByRole('button', { name: 'PDF 저장' }).click(),
])
const pdfPath = `${shots}/export.pdf`
await pdfDownload.saveAs(pdfPath)
console.log(`pdf downloaded: ${pdfDownload.suggestedFilename()} (${statSync(pdfPath).size} bytes)`)

// 앨범 파일 내보내기 → import on the list page
await page.getByRole('button', { name: '더 보기' }).click()
const [zipDownload] = await Promise.all([
  page.waitForEvent('download', { timeout: 60_000 }),
  page.getByRole('menuitem', { name: '앨범 파일로 내보내기' }).click(),
])
const zipPath = `${shots}/export.album.zip`
await zipDownload.saveAs(zipPath)
console.log(`zip downloaded: ${zipDownload.suggestedFilename()} (${statSync(zipPath).size} bytes)`)
await page.goto(base)
await page.waitForSelector('article')
await page.locator('input[type=file][accept*="zip"]').setInputFiles(zipPath)
await page.waitForTimeout(1200)
console.log(`albums after import: ${await page.locator('article').count()}`)
await page.locator('input[type=file][accept*="zip"]').setInputFiles(resolve('tmp/samples', 'notes.txt'))
await page.waitForTimeout(600)
console.log(`bad import toast shown: ${(await page.getByText('앨범 파일을 읽을 수 없어요').count()) > 0}`)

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
await phone.screenshot({ path: `${shots}/06-editor-phone.png`, fullPage: false })
await phone.getByRole('button', { name: /순서 바꾸기/ }).click()
await phone.waitForTimeout(700)
await phone.screenshot({ path: `${shots}/07-editor-phone-drawer.png`, fullPage: false })
const touch = await phone.evaluate(() => {
  // The desktop strip is still in the DOM (display:none); the drawer's strip is the last one.
  const lists = document.querySelectorAll('ol[aria-label="사진 순서"]')
  const li = lists[lists.length - 1]?.querySelector('li')
  const row = li?.parentElement?.parentElement
  return { touchAction: li ? getComputedStyle(li).touchAction : null, scrollable: row ? row.scrollWidth > row.clientWidth : false }
})
console.log(`phone strip touch-action: ${touch.touchAction}, horizontally scrollable: ${touch.scrollable}`)

await browser.close()
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors')
console.log(`screenshots in ${shots}`)
