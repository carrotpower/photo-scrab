import type { Box } from '@/lib/layout'

export const mmToPt = (mm: number): number => (mm * 72) / 25.4

/** Bottom edge of a top-origin mm box, as a pdf-lib (bottom-origin) y in points. */
export function pdfY(pageHmm: number, yMm: number, hMm: number): number {
  return mmToPt(pageHmm - yMm - hMm)
}

/** Guide-line positions (top-origin mm): the box split into `lines` equal bands, each line 1mm above its band's bottom. */
export function underlineYs(box: Box, lines: number): number[] {
  const band = box.h / lines
  return Array.from({ length: lines }, (_, i) => box.y + band * (i + 1) - 1)
}
