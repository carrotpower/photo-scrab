// Render public/icons/icon.svg to the PNG sizes the PWA manifest needs.
import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'node:fs'

const svg = readFileSync('public/icons/icon.svg', 'utf8')
const browser = await chromium.launch()
const page = await browser.newPage()

async function render(size, out, { maskable = false } = {}) {
  await page.setViewportSize({ width: size, height: size })
  // Maskable icons keep the artwork inside the safe zone (80%) on a solid background.
  const inner = maskable ? Math.round(size * 0.8) : size
  const pad = Math.round((size - inner) / 2)
  await page.setContent(
    `<html><body style="margin:0;background:${maskable ? '#1e8f5e' : 'transparent'}">
       <div style="position:absolute;left:${pad}px;top:${pad}px;width:${inner}px;height:${inner}px">${svg}</div>
     </body></html>`,
  )
  const buf = await page.screenshot({ omitBackground: !maskable, clip: { x: 0, y: 0, width: size, height: size } })
  writeFileSync(out, buf)
  console.log(`${out} (${buf.length} bytes)`)
}

await render(192, 'public/icons/icon-192.png')
await render(512, 'public/icons/icon-512.png')
await render(512, 'public/icons/maskable-512.png', { maskable: true })
await browser.close()
