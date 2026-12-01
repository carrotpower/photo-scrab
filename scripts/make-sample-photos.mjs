// Realistic-ish sample photos for browser checks: tmp/samples/*.jpg
// Gradients with a label block, mixed orientations, EXIF DateTimeOriginal on most.
import { encode } from 'jpeg-js'
import { mkdirSync, writeFileSync } from 'node:fs'

function gradient(width, height, hue) {
  const data = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const t = x / width
      const s = y / height
      const [r, g, b] = hsl(hue + t * 40, 0.55, 0.45 + s * 0.3)
      // a dark bar so orientation/cropping is visible
      const bar = y > height * 0.8 && x < width * 0.3
      data[i] = bar ? 30 : r
      data[i + 1] = bar ? 30 : g
      data[i + 2] = bar ? 30 : b
      data[i + 3] = 255
    }
  }
  return encode({ data, width, height }, 85).data
}

function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  let [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255].map(Math.round)
}

function withExif(jpeg, dateTimeOriginal) {
  const ascii = new TextEncoder().encode(dateTimeOriginal + '\0')
  const tiff = new Uint8Array(8 + 18 + 18 + ascii.length)
  const dv = new DataView(tiff.buffer)
  tiff.set([0x49, 0x49, 0x2a, 0x00], 0)
  dv.setUint32(4, 8, true)
  dv.setUint16(8, 1, true)
  dv.setUint16(10, 0x8769, true)
  dv.setUint16(12, 4, true)
  dv.setUint32(14, 1, true)
  dv.setUint32(18, 26, true)
  dv.setUint32(22, 0, true)
  dv.setUint16(26, 1, true)
  dv.setUint16(28, 0x9003, true)
  dv.setUint16(30, 2, true)
  dv.setUint32(32, ascii.length, true)
  dv.setUint32(36, 44, true)
  dv.setUint32(40, 0, true)
  tiff.set(ascii, 44)
  const exifHeader = new TextEncoder().encode('Exif\0\0')
  const app1Len = 2 + exifHeader.length + tiff.length
  const app1 = new Uint8Array(4 + exifHeader.length + tiff.length)
  app1.set([0xff, 0xe1, app1Len >> 8, app1Len & 0xff], 0)
  app1.set(exifHeader, 4)
  app1.set(tiff, 4 + exifHeader.length)
  const out = new Uint8Array(2 + app1.length + jpeg.length - 2)
  out.set([0xff, 0xd8], 0)
  out.set(app1, 2)
  out.set(jpeg.subarray(2), 2 + app1.length)
  return out
}

mkdirSync('tmp/samples', { recursive: true })
const specs = [
  ['01-landscape.jpg', 1600, 1200, 200, '2026:11:14 09:12:00'],
  ['02-portrait.jpg', 1200, 1600, 30, '2026:11:14 09:40:00'],
  ['03-portrait.jpg', 1200, 1600, 120, '2026:11:14 10:05:00'],
  ['04-landscape.jpg', 1600, 1200, 300, '2026:11:14 10:30:00'],
  ['05-landscape.jpg', 1600, 1200, 60, '2026:11:14 11:15:00'],
  ['06-portrait.jpg', 1200, 1600, 260, '2026:11:14 12:00:00'],
  ['07-landscape.jpg', 1600, 1200, 180, '2026:11:14 13:30:00'],
  ['08-portrait.jpg', 1200, 1600, 340, '2026:11:14 14:10:00'],
  ['09-landscape.jpg', 1600, 1200, 90, '2026:11:14 15:00:00'],
  ['10-kakao-nodate.jpg', 1600, 1200, 20, null],
  ['11-pano.jpg', 2400, 800, 150, '2026:11:14 16:45:00'],
]
for (const [name, w, h, hue, dt] of specs) {
  const base = gradient(w, h, hue)
  writeFileSync(`tmp/samples/${name}`, dt ? withExif(base, dt) : base)
}
writeFileSync('tmp/samples/notes.txt', 'not a photo')
console.log(`wrote ${specs.length} sample photos + notes.txt to tmp/samples`)
