import { PDFDocument, type PDFFont, type PDFPage } from 'pdf-lib'
import { pdfLibFontkit } from './fontkitAdapter'
import { coverLayout } from '@/lib/cover/layout'
import type { Box, LayoutMetrics } from '@/lib/layout'
import { createMeasurer, fitSingleLine, truncateToWidth, type TextMeasurer } from '@/lib/text/measure'
import { COVER_SUB_PT, COVER_TITLE_PT } from '@/lib/text/typography'
import { centredX, mmToPt, pdfY } from './draw'
import { MUTED_COLOR, TEXT_COLOR } from './render'

export interface CoverPhoto {
  /** JPEG bytes (the print-size copy). */
  jpegBytes: Uint8Array
  width: number
  height: number
}

export interface CoverInput {
  title: string
  period: string
  line: string
  photo: CoverPhoto | null
  fontBytes: Uint8Array
  metrics: LayoutMetrics
}

/**
 * The cover as its own two-page PDF: the front cover (photo, title, period, one line)
 * and a blank back, so a print shop can run it double-sided on heavier stock,
 * separately from the body.
 */
export async function renderCoverPdf(input: CoverInput): Promise<Uint8Array> {
  const { title, period, line, photo, fontBytes, metrics: m } = input
  const doc = await PDFDocument.create()
  doc.registerFontkit(pdfLibFontkit)
  const font = await doc.embedFont(fontBytes, { subset: true })
  const tm = createMeasurer(fontBytes)

  const front = doc.addPage([mmToPt(m.pageW), mmToPt(m.pageH)])
  const layout = coverLayout(m, photo ? photo.width / photo.height : null)
  if (photo && layout.photo) {
    const image = await doc.embedJpg(photo.jpegBytes)
    const b = layout.photo
    front.drawImage(image, { x: mmToPt(b.x), y: pdfY(m.pageH, b.y, b.h), width: mmToPt(b.w), height: mmToPt(b.h) })
  }
  drawCentred(front, font, tm, m, layout.title, title, COVER_TITLE_PT.max, COVER_TITLE_PT.min, TEXT_COLOR)
  drawCentred(front, font, tm, m, layout.period, period, COVER_SUB_PT, COVER_SUB_PT, MUTED_COLOR)
  drawCentred(front, font, tm, m, layout.line, line, COVER_SUB_PT, COVER_SUB_PT, TEXT_COLOR)

  doc.addPage([mmToPt(m.pageW), mmToPt(m.pageH)]) // blank back cover
  return doc.save()
}

function drawCentred(
  page: PDFPage,
  font: PDFFont,
  tm: TextMeasurer,
  m: LayoutMetrics,
  box: Box,
  text: string,
  maxPt: number,
  minPt: number,
  color: typeof TEXT_COLOR,
) {
  const t = text.trim()
  if (t === '') return
  const size = fitSingleLine(t, box.w, maxPt, minPt, tm) ?? minPt
  const shown = truncateToWidth(t, box.w, size, tm)
  const baselineY = box.y + box.h / 2 + capHeightMm(size) / 2
  page.drawText(shown, { x: mmToPt(centredX(box, tm.widthMm(shown, size))), y: pdfY(m.pageH, baselineY, 0), size, font, color })
}

/** Approximate cap height for vertical centring: ~0.7em, in mm. */
function capHeightMm(sizePt: number): number {
  return (sizePt * 0.7 * 25.4) / 72
}
