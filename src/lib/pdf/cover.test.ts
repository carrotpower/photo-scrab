import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { metricsFor } from '@/lib/layout'
import { renderCoverPdf } from './cover'

const landscape = new Uint8Array(readFileSync('tests/fixtures/landscape.jpg'))
const fontBytes = new Uint8Array(readFileSync('public/fonts/Pretendard-Regular.ttf'))

describe('renderCoverPdf', () => {
  it('makes a two-page A4 PDF: the front cover and a blank back', async () => {
    const bytes = await renderCoverPdf({
      title: '경주 여행',
      period: '2026.11.14 – 11.20',
      line: '서연이',
      photo: { jpegBytes: landscape, width: 4, height: 3 },
      fontBytes,
      metrics: metricsFor('normal', 'double'),
    })
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPageCount()).toBe(2)
    const { width, height } = doc.getPage(0).getSize()
    expect(width).toBeCloseTo(595.28, 1)
    expect(height).toBeCloseTo(841.89, 1)
  })

  it('renders with no photo, no period and no line (title only)', async () => {
    const bytes = await renderCoverPdf({ title: '', period: '', line: '', photo: null, fontBytes, metrics: metricsFor('small') })
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2)
  })
})
