import type { Box } from '@/lib/layout'

export const mmToPt = (mm: number): number => (mm * 72) / 25.4

/** Bottom edge of a top-origin mm box, as a pdf-lib (bottom-origin) y in points. */
export function pdfY(pageHmm: number, yMm: number, hMm: number): number {
  return mmToPt(pageHmm - yMm - hMm)
}

/** Guide-line positions (top-origin mm): `lines` bands of `pitch` from the box top, each line 1mm above its band's bottom. */
export function underlineYs(box: Box, lines: number, pitch: number): number[] {
  return Array.from({ length: lines }, (_, i) => box.y + pitch * (i + 1) - 1)
}

/** Left edge (mm) that centres text of width `textW` inside the box. */
export function centredX(box: Box, textW: number): number {
  return box.x + (box.w - textW) / 2
}
