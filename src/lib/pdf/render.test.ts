import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { layoutAlbum, metricsFor } from '@/lib/layout'
import { centredX, mmToPt, pdfY, underlineYs } from './draw'
import { renderAlbumPdf, type RenderPhoto } from './render'

const landscape = new Uint8Array(readFileSync('tests/fixtures/landscape.jpg'))
const portrait = new Uint8Array(readFileSync('tests/fixtures/portrait.jpg'))
const fontBytes = new Uint8Array(readFileSync('public/fonts/Pretendard-Regular.ttf'))

describe('draw helpers', () => {
  it('underlineYs places lines at a fixed pitch from the box top, each 1mm above its band bottom', () => {
    expect(underlineYs({ x: 0, y: 100, w: 50, h: 20 }, 2, 10)).toEqual([109, 119])
    expect(underlineYs({ x: 0, y: 100, w: 50, h: 30 }, 3, 10)).toEqual([109, 119, 129])
    const tall = underlineYs({ x: 0, y: 100, w: 40, h: 106.25 }, 10, 10)
    expect(tall).toHaveLength(10)
    expect(tall[9]).toBeLessThanOrEqual(100 + 106.25)
  })

  it('centredX puts text of a given width in the middle of the box', () => {
    expect(centredX({ x: 32, y: 12, w: 146, h: 18 }, 46)).toBe(82)
    expect(centredX({ x: 10, y: 0, w: 100, h: 10 }, 100)).toBe(10)
  })

  it('pdfY flips the axis to the box bottom edge', () => {
    expect(pdfY(297, 12, 18)).toBeCloseTo(mmToPt(297 - 12 - 18), 6)
    expect(mmToPt(25.4)).toBeCloseTo(72, 6)
  })
})

describe('renderAlbumPdf', () => {
  it('renders a double-sided bound album: two pages, gutter alternating, nothing thrown', async () => {
    const aspects = Array.from({ length: 8 }, (_, i) => ({ id: `l${i}`, aspect: 4 / 3 }))
    const pages = layoutAlbum(aspects, 'normal', 'double')
    expect(pages).toHaveLength(2)
    const photos = new Map<string, RenderPhoto>(aspects.map(({ id }) => [id, { jpegBytes: landscape, capturedAt: null, comment: '' }]))
    const bytes = await renderAlbumPdf({ title: '제본', pages, photos, fontBytes, metrics: metricsFor('normal', 'double') })
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPageCount()).toBe(2)
  })

  it('renders one A4 page per layout page with a subset font', async () => {
    const aspects = [
      { id: 'a', aspect: 4 / 3 },
      { id: 'b', aspect: 3 / 4 },
      { id: 'c', aspect: 4 / 3 },
      { id: 'd', aspect: 4 / 3 },
      { id: 'e', aspect: 3 / 4 },
      { id: 'f', aspect: 4 / 3 },
      { id: 'g', aspect: 3 / 4 },
    ]
    const pages = layoutAlbum(aspects, 'normal')
    expect(pages.length).toBeGreaterThan(1)
    const photos = new Map<string, RenderPhoto>(
      aspects.map(({ id, aspect }, i) => [
        id,
        {
          jpegBytes: aspect > 1 ? landscape : portrait,
          capturedAt: i % 3 === 1 ? null : `2026-11-14T1${i}:0${i}:00`,
          comment: i === 0 ? '첨성대 앞에서 아이와 함께' : i === 2 ? '첫째 줄\n둘째 줄' : '',
        },
      ]),
    )
    const bytes = await renderAlbumPdf({ title: '경주 여행', pages, photos, fontBytes, metrics: metricsFor('normal') })
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPageCount()).toBe(pages.length)
    const { width, height } = doc.getPage(0).getSize()
    expect(width).toBeCloseTo(595.28, 1)
    expect(height).toBeCloseTo(841.89, 1)
    expect(bytes.byteLength).toBeLessThan(600_000) // 서브셋 임베딩: 폰트 전체(2.7MB)가 들어가지 않음
    if (process.env.WRITE_SAMPLE) {
      mkdirSync('tmp', { recursive: true })
      writeFileSync('tmp/sample.pdf', bytes)
    }
  })

  it('renders an empty title and a photo with no date/comment without throwing', async () => {
    const pages = layoutAlbum([{ id: 'a', aspect: 4 / 3 }], 'small')
    const photos = new Map<string, RenderPhoto>([['a', { jpegBytes: landscape, capturedAt: null, comment: '' }]])
    const bytes = await renderAlbumPdf({ title: '', pages, photos, fontBytes, metrics: metricsFor('small') })
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1)
  })

  it('throws when a page references a photo that was not supplied', async () => {
    const pages = layoutAlbum([{ id: 'missing', aspect: 1 }], 'normal')
    await expect(
      renderAlbumPdf({ title: 't', pages, photos: new Map(), fontBytes, metrics: metricsFor('normal') }),
    ).rejects.toThrow(/missing/)
  })
})
