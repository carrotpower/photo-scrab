/**
 * Page and layout dimensions. All values are millimetres on an A4 portrait page
 * whose origin is the top-left corner.
 */
export type SizePreset = 'normal' | 'large' | 'small' | 'xlarge'

/**
 * How the printed pages will be kept. 'none' = clear-file sleeves, uniform 12mm margins.
 * 'single' = bound after single-sided printing: a 20mm spine margin on the left of every page.
 * 'double' = bound after double-sided printing: the gutter alternates, left on odd pages
 * (page 1, 3, …: index 0, 2, …) and right on even pages, so it is always at the spine.
 */
export type Binding = 'none' | 'single' | 'double'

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
  binding: Binding
  /** Margin on the spine side when the album is bound (replaces the 12mm there); print shops ask for 15–20mm. */
  spineMargin: 20
  titleH: 18
  titleGap: 6
  /** Target photo height of a row; the preset changes only this. */
  baseRowH: number
  dateH: 4
  commentH: 20
  commentHMax: 30
  /** Distance between handwriting guide lines in a comment box; the box height decides how many fit. */
  commentLinePitch: 10
  /** A side comment box beside a tall photo stops at this many guide lines; the rest stays blank. */
  sideCommentMaxLines: 8
  rowGap: 6
  photoGap: 5
  /** Most photos one row may hold; 크게 stops at 2 (a pair of portraits), 아주 크게 at 1. */
  maxPerRow: number
  /** 크게: photos are paired by position (1·2, 3·4, …), two to a page, instead of the row DP. A pair of
   *  portraits shares one justified row (91×121 each, comments below); any other pair stacks as two
   *  side-comment rows. Pairing by position is what keeps a landscape from being stranded alone on a page. */
  pairByPosition: boolean
  /** Most photos a row may hold when it mixes landscape and portrait: 보통 2 (a portrait beside a landscape and
   *  another portrait came out 47mm wide), 크게 1 (each stands alone with a side comment, two to a page). */
  maxMixedPerRow: number
  /** How far the last row (or a lone photo's row) may grow above baseRowH to reach full width.
   *  작게 allows a full row of three portraits (78mm, the tallest row the album has anyway), so three
   *  leftover portraits fill the width like 보통 instead of hugging the left at 41×55. 보통 allows a
   *  landscape + portrait pair (87mm) so the album's last such row matches the one above it. */
  maxStretch: number
  /** A photo that has a page to itself may grow this far above baseRowH... */
  lonePageStretch: 1.6
  /** ...as long as its side comment keeps at least this width. */
  minSideCommentW: 40
  /** Cost weight when a row ends up shorter than baseRowH; shrinking hurts more than growing. */
  shrinkWeight: 6
  /** Cost weight when a row ends up taller than baseRowH. */
  growWeight: 0.2
  /** Cost added per single-photo row that is not the last row. 작게 raises it so three portraits
   *  stay together in a 78mm row instead of one being peeled off alone (base 44 makes 78 look "too tall"). */
  singlePenalty: number
  /** Cost added to a single-photo last row. */
  lastSinglePenalty: 0.05
  /** Minimum free width beside a lone photo for its comment to sit at the side. */
  minSideComment: 30
}

// A row of landscapes is as tall as the page width allows (2 per row ≈ 68mm, 3 per row ≈ 44mm),
// so each preset is tuned so its base height lands on a different count per row.
// xlarge: 150 is above any width-justified pair, so every photo stands alone (one per page).
const BASE_ROW_H: Record<SizePreset, number> = { normal: 65, large: 85, small: 44, xlarge: 150 }
const MAX_PER_ROW: Record<SizePreset, number> = { small: 3, normal: 3, large: 2, xlarge: 1 }
const MAX_MIXED_PER_ROW: Record<SizePreset, number> = { small: 3, normal: 2, large: 1, xlarge: 1 }
const PORTRAIT_ASPECT = 3 / 4
/** Height of a width-justified row of three 3:4 portraits (≈78mm): the tallest row 작게 ever builds. */
const FULL_PORTRAIT_ROW_H = (186 - 2 * 5) / (3 * PORTRAIT_ASPECT)
const LANDSCAPE_ASPECT = 4 / 3
/** Height of a width-justified landscape + portrait pair (≈87mm): 보통's tallest everyday row. */
const MIXED_PAIR_ROW_H = (186 - 5) / (LANDSCAPE_ASPECT + PORTRAIT_ASPECT)
const MAX_STRETCH: Record<SizePreset, number> = {
  small: FULL_PORTRAIT_ROW_H / BASE_ROW_H.small,
  normal: MIXED_PAIR_ROW_H / BASE_ROW_H.normal,
  large: 1.25,
  xlarge: 1.25,
}
const SINGLE_PENALTY: Record<SizePreset, number> = { small: 0.4, normal: 0.18, large: 0.18, xlarge: 0.18 }

export function metricsFor(preset: SizePreset, binding: Binding = 'none'): LayoutMetrics {
  return {
    pageW: 210,
    pageH: 297,
    margin: 12,
    binding,
    spineMargin: 20,
    titleH: 18,
    titleGap: 6,
    baseRowH: BASE_ROW_H[preset],
    dateH: 4,
    commentH: 20,
    commentHMax: 30,
    commentLinePitch: 10,
    sideCommentMaxLines: 8,
    rowGap: 6,
    photoGap: 5,
    maxPerRow: MAX_PER_ROW[preset],
    pairByPosition: preset === 'large',
    maxMixedPerRow: MAX_MIXED_PER_ROW[preset],
    maxStretch: MAX_STRETCH[preset],
    lonePageStretch: 1.6,
    minSideCommentW: 40,
    shrinkWeight: 6,
    growWeight: 0.2,
    singlePenalty: SINGLE_PENALTY[preset],
    lastSinglePenalty: 0.05,
    minSideComment: 30,
  }
}

/** How much wider the spine margin is than the ordinary one (0 without binding). */
export function gutterWidth(m: LayoutMetrics): number {
  return m.binding === 'none' ? 0 : m.spineMargin - m.margin
}

/** Width available to photos: the same on every page, so rows never depend on which page they land on. */
export function contentWidth(m: LayoutMetrics): number {
  return m.pageW - 2 * m.margin - gutterWidth(m)
}

/** Which edge of this page (0-based index) carries the binding gutter, if any. */
export function gutterSide(m: LayoutMetrics, pageIndex: number): 'left' | 'right' | null {
  if (m.binding === 'none') return null
  if (m.binding === 'single') return 'left'
  return pageIndex % 2 === 0 ? 'left' : 'right'
}

/** Where the content starts on this page: the spine margin when the gutter is on the left, else the ordinary margin. */
export function leftMargin(m: LayoutMetrics, pageIndex: number): number {
  return gutterSide(m, pageIndex) === 'left' ? m.spineMargin : m.margin
}

/** The page number sits on the outer edge, away from the spine. */
export function pageNumberAlign(m: LayoutMetrics, pageIndex: number): 'left' | 'right' {
  return gutterSide(m, pageIndex) === 'right' ? 'left' : 'right'
}

export function bodyTop(m: LayoutMetrics): number {
  return m.margin + m.titleH + m.titleGap
}

export function bodyHeight(m: LayoutMetrics): number {
  return m.pageH - m.margin - bodyTop(m)
}

const PAGE_NUMBER_W = 20

/** Centred on the content area: the page-number width is kept free on both sides so the title sits exactly mid-content. */
export function titleBox(m: LayoutMetrics, pageIndex = 0): Box {
  return { x: leftMargin(m, pageIndex) + PAGE_NUMBER_W, y: m.margin, w: contentWidth(m) - 2 * PAGE_NUMBER_W, h: m.titleH }
}

export function pageNumberBox(m: LayoutMetrics, pageIndex = 0): Box {
  const left = leftMargin(m, pageIndex)
  const x = pageNumberAlign(m, pageIndex) === 'left' ? left : left + contentWidth(m) - PAGE_NUMBER_W
  return { x, y: m.margin, w: PAGE_NUMBER_W, h: m.titleH }
}
