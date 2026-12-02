import { bodyHeight, bodyTop, contentWidth, leftMargin, type Box, type LayoutMetrics } from './metrics'
import type { Row } from './rows'

export interface PlacedPhoto {
  id: string
  /** Photo area in absolute page mm (origin top-left). */
  photo: Box
  /** Thin band directly above the photo for the capture date. */
  dateBox: Box
  /** Comment area: below the photo, or beside it for a wide-comment row. */
  commentBox: Box
  /** Guide lines that fit the box at the fixed pitch (at least 1). */
  commentLines: number
  sideComment: boolean
}

export interface Page {
  index: number
  photos: PlacedPhoto[]
}

function baseRowHeight(row: Row, m: LayoutMetrics): number {
  return m.dateH + row.photoH + (row.wideComment ? 0 : m.commentH)
}

/**
 * Pack rows onto pages in order, then fill each page's leftover height by
 * growing the below-photo comment boxes (up to commentHMax) and sharing what
 * remains equally between the top, the gaps between rows and the bottom, so the
 * rows sit centred instead of drifting apart. The final page of a multi-page album is
 * left top-aligned at base sizes when it is less than half full; a one-page album is
 * always filled so a short album does not hug the top of an otherwise empty page.
 */
export function paginate(rows: Row[], m: LayoutMetrics): Page[] {
  const bodyH = bodyHeight(m)
  const groups: Row[][] = []
  let current: Row[] = []
  let used = 0

  for (const row of rows) {
    const h = baseRowHeight(row, m)
    const needed = used + h + (current.length > 0 ? m.rowGap : 0)
    if (current.length > 0 && needed > bodyH) {
      groups.push(current)
      current = [row]
      used = h
    } else {
      current.push(row)
      used = needed
    }
  }
  if (current.length > 0) groups.push(current)

  return groups.map((group, index) => ({
    index,
    // Only the last of several pages hugs the top; a one-page album is filled like any other page.
    photos: placeRows(group, groups.length > 1 && index === groups.length - 1, m, index),
  }))
}

/** How many guide lines fit a box of this height at the fixed pitch. */
function linesFor(boxH: number, m: LayoutMetrics): number {
  return Math.max(1, Math.floor(boxH / m.commentLinePitch))
}

/**
 * On a page made only of side-comment rows (one photo each) the comment boxes cannot grow,
 * so the leftover height goes to the photos instead: each may grow to lonePageStretch × base
 * height as long as its side comment keeps minSideCommentW, and the leftover is shared
 * among those that can still grow. A lone portrait on its own page gets 1.6×; on a 크게 page
 * that pairs a landscape with a portrait, the portrait takes the room the landscape cannot use.
 * Landscapes usually cannot grow (the comment would vanish) and stay as the row engine sized them.
 */
function growSideRows(rows: Row[], m: LayoutMetrics): Row[] {
  if (!rows.every((r) => r.wideComment && r.photos.length === 1)) return rows
  const used = rows.reduce((s, r) => s + baseRowHeight(r, m), 0) + (rows.length - 1) * m.rowGap
  let leftover = bodyHeight(m) - used
  const heights = rows.map((r) => r.photoH)
  const caps = rows.map((r) => {
    const aspect = r.photos[0].w / r.photoH
    return Math.min(m.baseRowH * m.lonePageStretch, (contentWidth(m) - m.minSideCommentW - m.photoGap) / aspect)
  })
  // Water-fill: share the leftover equally, re-sharing what capped rows could not take.
  let open = rows.map((_, i) => i).filter((i) => caps[i] > heights[i])
  while (leftover > 1e-9 && open.length > 0) {
    const share = leftover / open.length
    const next: number[] = []
    for (const i of open) {
      const grow = Math.min(share, caps[i] - heights[i])
      heights[i] += grow
      leftover -= grow
      if (caps[i] - heights[i] > 1e-9) next.push(i)
    }
    open = next
  }
  return rows.map((r, i) => {
    if (heights[i] <= r.photoH) return r
    const p = r.photos[0]
    const w = (p.w / r.photoH) * heights[i]
    return { ...r, photoH: heights[i], width: w, photos: [{ ...p, w }] }
  })
}

function placeRows(rows: Row[], isLastPage: boolean, m: LayoutMetrics, pageIndex: number): PlacedPhoto[] {
  const bodyH = bodyHeight(m)
  const W = contentWidth(m)
  const group = growSideRows(rows, m)
  const used = group.reduce((s, r) => s + baseRowHeight(r, m), 0) + (group.length - 1) * m.rowGap
  const leftover = Math.max(0, bodyH - used)
  const fill = !(isLastPage && used < bodyH / 2) && leftover > 0

  let commentH = m.commentH
  let rowGap = m.rowGap
  let topOffset = 0
  if (fill) {
    const belowCount = group.filter((r) => !r.wideComment).length
    const grow = belowCount > 0 ? Math.min(m.commentHMax - m.commentH, leftover / belowCount) : 0
    commentH = m.commentH + grow
    const remaining = leftover - grow * belowCount
    // One share above the first row, one in each gap, one below the last row.
    const share = remaining / (group.length + 1)
    topOffset = share
    rowGap = m.rowGap + share
  }
  const commentLines = linesFor(commentH, m)

  const placed: PlacedPhoto[] = []
  let y = bodyTop(m) + topOffset
  group.forEach((row, i) => {
    if (i > 0) y += rowGap
    const photoY = y + m.dateH
    for (const p of row.photos) {
      const x = leftMargin(m, pageIndex) + p.x
      const photo: Box = { x, y: photoY, w: p.w, h: row.photoH }
      const dateBox: Box = { x, y, w: p.w, h: m.dateH }
      if (row.wideComment) {
        const cx = x + p.w + m.photoGap
        placed.push({
          id: p.id,
          photo,
          dateBox,
          commentBox: { x: cx, y: photoY, w: W - p.w - m.photoGap, h: row.photoH },
          commentLines: Math.min(linesFor(row.photoH, m), m.sideCommentMaxLines),
          sideComment: true,
        })
      } else {
        placed.push({
          id: p.id,
          photo,
          dateBox,
          commentBox: { x, y: photoY + row.photoH, w: p.w, h: commentH },
          commentLines,
          sideComment: false,
        })
      }
    }
    y += m.dateH + row.photoH + (row.wideComment ? 0 : commentH)
  })
  return placed
}
