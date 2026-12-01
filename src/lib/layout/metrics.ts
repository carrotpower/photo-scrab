/**
 * Page and layout dimensions. All values are millimetres on an A4 portrait page
 * whose origin is the top-left corner.
 */
export type SizePreset = 'normal' | 'large' | 'small'

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface LayoutMetrics {
  pageW: 210
  pageH: 297
  margin: 12
  titleH: 18
  titleGap: 6
  /** Target photo height of a row; the preset changes only this. */
  baseRowH: number
  dateH: 4
  commentH: 18
  commentHMax: 30
  rowGap: 6
  photoGap: 5
  maxPerRow: 3
  /** How far the last row may grow above baseRowH to reach full width. */
  maxStretch: 1.25
  /** DP cost added to a single-photo row that is not the last row. */
  singlePenalty: 4
  /** Minimum free width beside a lone photo for its comment to sit at the side. */
  minSideComment: 30
}

const BASE_ROW_H: Record<SizePreset, number> = { normal: 65, large: 85, small: 50 }

export function metricsFor(preset: SizePreset): LayoutMetrics {
  return {
    pageW: 210,
    pageH: 297,
    margin: 12,
    titleH: 18,
    titleGap: 6,
    baseRowH: BASE_ROW_H[preset],
    dateH: 4,
    commentH: 18,
    commentHMax: 30,
    rowGap: 6,
    photoGap: 5,
    maxPerRow: 3,
    maxStretch: 1.25,
    singlePenalty: 4,
    minSideComment: 30,
  }
}

export function contentWidth(m: LayoutMetrics): number {
  return m.pageW - 2 * m.margin
}

export function bodyTop(m: LayoutMetrics): number {
  return m.margin + m.titleH + m.titleGap
}

export function bodyHeight(m: LayoutMetrics): number {
  return m.pageH - m.margin - bodyTop(m)
}

const PAGE_NUMBER_W = 20

export function titleBox(m: LayoutMetrics): Box {
  return { x: m.margin, y: m.margin, w: contentWidth(m) - PAGE_NUMBER_W, h: m.titleH }
}

export function pageNumberBox(m: LayoutMetrics): Box {
  return { x: m.pageW - m.margin - PAGE_NUMBER_W, y: m.margin, w: PAGE_NUMBER_W, h: m.titleH }
}
