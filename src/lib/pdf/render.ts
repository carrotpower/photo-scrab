import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { pdfLibFontkit } from './fontkitAdapter'
import { pageNumberAlign, pageNumberBox, titleBox, type Box, type LayoutMetrics, type Page } from '@/lib/layout'
import { formatCaptured } from '@/lib/model/format'
import { createMeasurer, fitLinesOrTruncate, fitSingleLine, truncateToWidth, type TextMeasurer } from '@/lib/text/measure'
import { COMMENT_INSET, COMMENT_PT, DATE_PT, PAGE_NUMBER_PT, TITLE_PT } from '@/lib/text/typography'
import { centredX, mmToPt, pdfY, underlineYs } from './draw'

export interface RenderPhoto {
  jpegBytes: Uint8Array
  capturedAt: string | null
  comment: string
}

export interface RenderInput {
  title: string
  pages: Page[]
  photos: Map<string, RenderPhoto>
  fontBytes: Uint8Array
  metrics: LayoutMetrics
}

export const TEXT_COLOR = rgb(0x22 / 255, 0x22 / 255, 0x22 / 255)
export const MUTED_COLOR = rgb(0x77 / 255, 0x77 / 255, 0x77 / 255)
export const RULE_COLOR = rgb(0xc8 / 255, 0xc8 / 255, 0xc8 / 255)
export const RULE_WIDTH_PT = 0.3

export { TITLE_PT, COMMENT_PT, DATE_PT, PAGE_NUMBER_PT, COMMENT_INSET }

interface Ctx {
  page: PDFPage
  font: PDFFont
  tm: TextMeasurer
  m: LayoutMetrics
}

/** Draw every page of an album into a new PDF and return its bytes. */
export async function renderAlbumPdf(input: RenderInput): Promise<Uint8Array> {
  const { title, pages, photos, fontBytes, metrics: m } = input
  const doc = await PDFDocument.create()
  doc.registerFontkit(pdfLibFontkit)
  const font = await doc.embedFont(fontBytes, { subset: true })
  const tm = createMeasurer(fontBytes)
  const imageCache = new Map<string, Awaited<ReturnType<PDFDocument['embedJpg']>>>()

  for (const layoutPage of pages) {
    const page = doc.addPage([mmToPt(m.pageW), mmToPt(m.pageH)])
    const ctx: Ctx = { page, font, tm, m }
    drawTitle(ctx, title, layoutPage.index)
    drawPageNumber(ctx, layoutPage.index, pages.length)

    for (const placed of layoutPage.photos) {
      const photo = photos.get(placed.id)
      if (!photo) throw new Error(`photo data missing for id ${placed.id}`)
      let image = imageCache.get(placed.id)
      if (!image) {
        image = await doc.embedJpg(photo.jpegBytes)
        imageCache.set(placed.id, image)
      }
      const b = placed.photo
      page.drawImage(image, { x: mmToPt(b.x), y: pdfY(m.pageH, b.y, b.h), width: mmToPt(b.w), height: mmToPt(b.h) })
      drawDate(ctx, placed.dateBox, photo.capturedAt)
      drawComment(ctx, placed.commentBox, placed.commentLines, photo.comment)
    }
  }
  return doc.save()
}

function drawTitle({ page, font, tm, m }: Ctx, title: string, pageIndex: number) {
  const box = titleBox(m, pageIndex)
  if (title.trim() === '') {
    drawRule(page, box.x, box.y + box.h - 1, box.w)
    return
  }
  const size = fitSingleLine(title, box.w, TITLE_PT.max, TITLE_PT.min, tm) ?? TITLE_PT.min
  const text = truncateToWidth(title, box.w, size, tm)
  const baselineY = box.y + box.h / 2 + capHeightMm(size) / 2
  page.drawText(text, { x: mmToPt(centredX(box, tm.widthMm(text, size))), y: pdfY(m.pageH, baselineY, 0), size, font, color: TEXT_COLOR })
}

function drawPageNumber({ page, font, tm, m }: Ctx, pageIndex: number, total: number) {
  const box = pageNumberBox(m, pageIndex)
  const text = `${pageIndex + 1}/${total}`
  const w = tm.widthMm(text, PAGE_NUMBER_PT)
  const baselineY = box.y + box.h / 2 + capHeightMm(PAGE_NUMBER_PT) / 2
  // On the outer edge: right-aligned normally, left-aligned on a double-sided even page whose gutter is on the right.
  const x = pageNumberAlign(m, pageIndex) === 'left' ? box.x : box.x + box.w - w
  page.drawText(text, {
    x: mmToPt(x),
    y: pdfY(m.pageH, baselineY, 0),
    size: PAGE_NUMBER_PT,
    font,
    color: MUTED_COLOR,
  })
}

function drawDate({ page, font, m }: Ctx, box: Box, capturedAt: string | null) {
  const text = formatCaptured(capturedAt)
  if (text === '') return
  // bottom-left of the band, lifted a touch so descender-less digits sit on the photo edge
  page.drawText(text, { x: mmToPt(box.x), y: pdfY(m.pageH, box.y + box.h - 0.8, 0), size: DATE_PT, font, color: MUTED_COLOR })
}

function drawComment({ page, font, tm, m }: Ctx, box: Box, lines: number, comment: string) {
  const ys = underlineYs(box, lines, m.commentLinePitch)
  if (comment.trim() === '') {
    for (const y of ys) drawRule(page, box.x, y, box.w)
    return
  }
  // Never draws outside the box: text that no longer fits after a reflow is wrapped at 7pt and cut.
  const fitted = fitLinesOrTruncate(comment, box.w - 2 * COMMENT_INSET, lines, COMMENT_PT.max, COMMENT_PT.min, tm)
  fitted.lines.forEach((line, i) => {
    if (i >= ys.length) return
    page.drawText(line, {
      x: mmToPt(box.x + COMMENT_INSET),
      y: pdfY(m.pageH, ys[i] - 1, 0),
      size: fitted.sizePt,
      font,
      color: TEXT_COLOR,
    })
  })
}

function drawRule(page: PDFPage, xMm: number, yMm: number, wMm: number) {
  const pageH = page.getHeight()
  const y = pageH - mmToPt(yMm)
  page.drawLine({
    start: { x: mmToPt(xMm), y },
    end: { x: mmToPt(xMm + wMm), y },
    thickness: RULE_WIDTH_PT,
    color: RULE_COLOR,
  })
}

/** Approximate cap height for vertical centring: ~0.7em, in mm. */
function capHeightMm(sizePt: number): number {
  return (sizePt * 0.7 * 25.4) / 72
}
