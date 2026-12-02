import { contentWidth, type LayoutMetrics } from './metrics'

export interface PhotoAspect {
  id: string
  /** width / height */
  aspect: number
}

export interface RowPhoto {
  id: string
  /** Left edge relative to the row's left edge, mm. */
  x: number
  w: number
}

export interface Row {
  photos: RowPhoto[]
  /** Height of every photo in the row, mm. */
  photoH: number
  /** Width actually occupied; equals the content width for a justified row. */
  width: number
  /** A lone photo whose comment sits beside it instead of below. */
  wideComment: boolean
}

interface Candidate {
  row: Row
  cost: number
}

/**
 * Break an ordered list of photos into rows, Google-Photos style: every row
 * keeps the photos' order, a row's photos share one height, and rows are
 * stretched or shrunk to fill the content width. A dynamic program picks the
 * split whose row heights stay closest to the preset's base height.
 *
 * Costs are counted per photo, not per row, so a split into more rows is not
 * penalised just for having more rows. Shrinking below the base height costs
 * more than growing above it: that is what makes "large" prefer one landscape
 * per row where "normal" packs two.
 */
export function breakIntoRows(photos: PhotoAspect[], m: LayoutMetrics): Row[] {
  const n = photos.length
  if (n === 0) return []
  if (m.pairByPosition) return pairRows(photos, m)

  const best: number[] = new Array(n + 1).fill(Number.POSITIVE_INFINITY)
  const choice: (Candidate | null)[] = new Array(n + 1).fill(null)
  const from: number[] = new Array(n + 1).fill(-1)
  best[0] = 0

  for (let end = 1; end <= n; end++) {
    for (let k = 1; k <= m.maxPerRow && k <= end; k++) {
      const start = end - k
      if (!Number.isFinite(best[start])) continue
      const group = photos.slice(start, end)
      if (k > m.maxMixedPerRow && mixesOrientations(group)) continue
      const cand = buildRow(group, end === n, m)
      const total = best[start] + cand.cost
      if (total < best[end]) {
        best[end] = total
        choice[end] = cand
        from[end] = start
      }
    }
  }

  const rows: Row[] = []
  for (let end = n; end > 0; end = from[end]) rows.push(choice[end]!.row)
  return rows.reverse()
}

/**
 * 크게: two photos to a page, paired by position. Two portraits share one justified row;
 * every other photo gets a row of its own with a side comment (see LayoutMetrics.pairByPosition).
 */
function pairRows(photos: PhotoAspect[], m: LayoutMetrics): Row[] {
  const rows: Row[] = []
  for (let i = 0; i < photos.length; i += 2) {
    const pair = photos.slice(i, i + 2)
    if (pair.length === 2 && pair.every((p) => p.aspect < 1)) rows.push(buildRow(pair, false, m).row)
    else for (const p of pair) rows.push(buildRow([p], false, m).row)
  }
  return rows
}

/** Landscape (or square) and portrait side by side. */
function mixesOrientations(group: PhotoAspect[]): boolean {
  const portrait = group.map((p) => p.aspect < 1)
  return portrait.some(Boolean) && !portrait.every(Boolean)
}

function buildRow(group: PhotoAspect[], isLast: boolean, m: LayoutMetrics): Candidate {
  const W = contentWidth(m)
  const H0 = m.baseRowH
  // The last row is meant to grow (up to maxStretch) to fill the width, so growing it is free;
  // otherwise the DP would pull a photo forward into a 2-landscape row just to keep the last
  // row near the base height. Shrinking below the base still costs.
  const cost = (h: number) => (isLast && h >= H0 ? 0 : (h < H0 ? m.shrinkWeight : m.growWeight) * ((h - H0) / H0) ** 2)

  if (group.length === 1) {
    // A lone photo grows to the same 1.25x cap the last row gets, so it does not look lost.
    const { id, aspect } = group[0]
    let photoH = H0 * m.maxStretch
    let w = aspect * photoH
    if (w > W) {
      w = W
      photoH = W / aspect
    }
    const wideComment = W - w - m.photoGap >= m.minSideComment
    return {
      row: { photos: [{ id, x: 0, w }], photoH, width: w, wideComment },
      cost: cost(photoH) + (isLast ? m.lastSinglePenalty : m.singlePenalty),
    }
  }

  const gaps = (group.length - 1) * m.photoGap
  const sumAspect = group.reduce((s, p) => s + p.aspect, 0)
  const natural = (W - gaps) / sumAspect
  const photoH = isLast ? Math.min(natural, H0 * m.maxStretch) : natural

  const placed: RowPhoto[] = []
  let x = 0
  for (const p of group) {
    const w = p.aspect * photoH
    placed.push({ id: p.id, x, w })
    x += w + m.photoGap
  }
  const width = x - m.photoGap

  return {
    row: { photos: placed, photoH, width, wideComment: false },
    cost: group.length * cost(photoH),
  }
}
