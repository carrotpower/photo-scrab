import { describe, it, expect } from 'vitest'
import { metricsFor } from './metrics'
import { breakIntoRows, type Row } from './rows'

const m = metricsFor('normal') // W = 186, gap = 5, H0 = 65
const L = 4 / 3
const P = 3 / 4
const ph = (n: number, a: number) => Array.from({ length: n }, (_, i) => ({ id: `p${a}-${i}`, aspect: a }))
const widthOf = (r: Row) => r.photos[r.photos.length - 1].x + r.photos[r.photos.length - 1].w
const CAP = (186 - 5) / (L + P) // 보통의 마지막 줄·1장 줄 상한: 가로1+세로1이 꽉 찬 86.9mm

describe('breakIntoRows', () => {
  it('two landscapes fill one justified row', () => {
    const rows = breakIntoRows(ph(2, L), m)
    expect(rows).toHaveLength(1)
    expect(rows[0].photoH).toBeCloseTo((186 - 5) / (2 * L), 3) // ≈ 67.9
    expect(widthOf(rows[0])).toBeCloseTo(186, 3)
    expect(rows[0].width).toBeCloseTo(186, 3)
    expect(rows[0].photos[1].x).toBeCloseTo(rows[0].photos[0].w + 5, 3)
    expect(rows[0].wideComment).toBe(false)
  })

  it('mixes orientations in one row and keeps order', () => {
    const rows = breakIntoRows([{ id: 'a', aspect: L }, { id: 'b', aspect: P }, ...ph(2, L)], m)
    expect(rows).toHaveLength(2)
    expect(rows[0].photos.map((p) => p.id)).toEqual(['a', 'b'])
    expect(widthOf(rows[0])).toBeCloseTo(186, 3)
  })

  describe('a row that mixes landscape and portrait holds fewer photos', () => {
    it('normal: landscape + 2 portraits splits into [landscape, portrait] + [portrait] so the portraits are not 47mm wide', () => {
      const rows = breakIntoRows([{ id: 'a', aspect: L }, { id: 'b', aspect: P }, { id: 'c', aspect: P }], m)
      expect(rows.map((r) => r.photos.map((p) => p.id))).toEqual([['a', 'b'], ['c']])
      expect(rows[0].photoH).toBeCloseTo((186 - 5) / (L + P), 3) // 86.9mm: 가로 116×87, 세로 65×87
    })

    it('normal: three of one orientation still share a row', () => {
      expect(breakIntoRows(ph(3, P), m).map((r) => r.photos.length)).toEqual([3])
    })

    it('small: a mixed row may still hold three', () => {
      const rows = breakIntoRows([{ id: 'a', aspect: L }, { id: 'b', aspect: P }, { id: 'c', aspect: P }], metricsFor('small'))
      expect(rows.map((r) => r.photos.length)).toEqual([3])
    })

    it('large: landscape + portrait never share a row; each stands alone with a side comment', () => {
      const rows = breakIntoRows([{ id: 'a', aspect: L }, { id: 'b', aspect: P }], metricsFor('large'))
      expect(rows.map((r) => r.photos.map((p) => p.id))).toEqual([['a'], ['b']])
      for (const r of rows) {
        expect(r.photoH).toBeCloseTo(85 * 1.25, 3)
        expect(r.wideComment).toBe(true)
      }
    })

    it('large: landscape, portrait, portrait, landscape → four single rows in order', () => {
      const rows = breakIntoRows([{ id: 'a', aspect: L }, { id: 'b', aspect: P }, { id: 'c', aspect: P }, { id: 'd', aspect: L }], metricsFor('large'))
      expect(rows.map((r) => r.photos.map((p) => p.id))).toEqual([['a'], ['b'], ['c'], ['d']])
    })
  })

  it('never puts more than 3 photos in a row', () => {
    for (const r of breakIntoRows(ph(7, P), m)) expect(r.photos.length).toBeLessThanOrEqual(3)
  })

  it('avoids a single-photo row in the middle (7 landscapes)', () => {
    const rows = breakIntoRows(ph(7, L), m)
    expect(rows.slice(0, -1).every((r) => r.photos.length >= 2)).toBe(true)
  })

  it('any single-photo row is a wide-comment row at the last-row cap (86.9mm in 보통)', () => {
    const rows = breakIntoRows([...ph(5, L), { id: 'z', aspect: P }], m)
    for (const r of rows.filter((r) => r.photos.length === 1)) {
      expect(r.wideComment).toBe(true)
      expect(r.photoH).toBeCloseTo(CAP, 3)
    }
  })

  it('a lone photo album is a wide-comment row at the last-row cap', () => {
    const rows = breakIntoRows([{ id: 'only', aspect: L }], m)
    expect(rows).toHaveLength(1)
    expect(rows[0].photoH).toBeCloseTo(CAP, 3)
    expect(rows[0].wideComment).toBe(true)
    expect(rows[0].photos[0].w).toBeCloseTo(L * CAP, 3)
    expect(rows[0].width).toBeCloseTo(L * CAP, 3)
  })

  it('single wide panorama is capped to content width and comment goes below', () => {
    const rows = breakIntoRows([{ id: 'pano', aspect: 3.2 }], m)
    expect(rows).toHaveLength(1)
    expect(widthOf(rows[0])).toBeLessThanOrEqual(186)
    expect(rows[0].wideComment).toBe(false) // 옆 공간 < 30mm
    expect(rows[0].photoH).toBeCloseTo(186 / 3.2, 3)
  })

  it('an album of just two portraits stops at the last-row cap and is left-aligned', () => {
    const rows = breakIntoRows(ph(2, P), m)
    expect(rows).toHaveLength(1)
    expect(rows[0].photoH).toBeCloseTo(CAP, 3) // 자연 높이 120.7mm → 86.9mm로 제한
    expect(widthOf(rows[0])).toBeCloseTo(2 * P * CAP + 5, 3) // ≈ 135 < 186
    expect(rows[0].width).toBeCloseTo(widthOf(rows[0]), 6)
  })

  it('a non-last row is always justified to full width', () => {
    const rows = breakIntoRows([...ph(2, L), ...ph(3, L)], m)
    expect(rows.length).toBeGreaterThan(1)
    for (const r of rows.slice(0, -1)) expect(widthOf(r)).toBeCloseTo(186, 3)
  })

  it('empty input gives no rows', () => {
    expect(breakIntoRows([], m)).toEqual([])
  })

  it('preserves every photo exactly once in order', () => {
    const input = [L, P, L, L, P, P, P, L, 1.0, P, L].map((a, i) => ({ id: `i${i}`, aspect: a }))
    const ids = breakIntoRows(input, m).flatMap((r) => r.photos.map((p) => p.id))
    expect(ids).toEqual(input.map((p) => p.id))
  })

  describe('presets change how many landscapes share a row', () => {
    it('large: landscapes go one per row at 1.25x base height with a side comment', () => {
      const rows = breakIntoRows(ph(4, L), metricsFor('large'))
      expect(rows.map((r) => r.photos.length)).toEqual([1, 1, 1, 1])
      for (const r of rows) {
        expect(r.photoH).toBeCloseTo(85 * 1.25, 3) // 106.25mm → 폭 141.7mm
        expect(r.wideComment).toBe(true)
      }
    })

    it('large: photos are paired by position; a pair of portraits shares one justified row', () => {
      const rows = breakIntoRows(ph(3, P), metricsFor('large'))
      expect(rows.map((r) => r.photos.length)).toEqual([2, 1])
      expect(rows[0].photoH).toBeCloseTo((186 - 5) / (2 * P), 3) // 120.7mm, 91mm wide each
      expect(rows[0].wideComment).toBe(false)
      expect(rows[1].wideComment).toBe(true)
    })

    it('large: a pair of portraits is justified even when it ends the album', () => {
      const rows = breakIntoRows(ph(2, P), metricsFor('large'))
      expect(rows.map((r) => r.photos.length)).toEqual([2])
      expect(rows[0].width).toBeCloseTo(186, 3)
    })

    it('large: the pairing follows position, so portrait, portrait, landscape, portrait → [2], [1], [1]', () => {
      const rows = breakIntoRows([{ id: 'a', aspect: P }, { id: 'b', aspect: P }, { id: 'c', aspect: L }, { id: 'd', aspect: P }], metricsFor('large'))
      expect(rows.map((r) => r.photos.map((p) => p.id))).toEqual([['a', 'b'], ['c'], ['d']])
    })

    it('large: landscape, portrait, portrait → the two portraits are in different pairs and stand alone', () => {
      const rows = breakIntoRows([{ id: 'a', aspect: L }, { id: 'b', aspect: P }, { id: 'c', aspect: P }], metricsFor('large'))
      expect(rows.map((r) => r.photos.map((p) => p.id))).toEqual([['a'], ['b'], ['c']])
    })

    it('large: two landscapes never share a row', () => {
      expect(breakIntoRows(ph(2, L), metricsFor('large')).map((r) => r.photos.length)).toEqual([1, 1])
    })

    it('normal: landscapes go two per row', () => {
      expect(breakIntoRows(ph(6, L), metricsFor('normal')).map((r) => r.photos.length)).toEqual([2, 2, 2])
    })

    it('small: three leftover portraits fill the last row at 59×78 like 보통 does, not 41×55 hugging the left', () => {
      const rows = breakIntoRows([...ph(3, L), ...ph(3, P)], metricsFor('small'))
      expect(rows.map((r) => r.photos.length)).toEqual([3, 3])
      expect(rows[1].photoH).toBeCloseTo((186 - 10) / (3 * P), 3) // 78.2
      expect(rows[1].width).toBeCloseTo(186, 3)
    })

    it('small: two leftover portraits stop at 78mm and stay left-aligned instead of growing to 121mm', () => {
      const rows = breakIntoRows(ph(2, P), metricsFor('small'))
      expect(rows.map((r) => r.photos.length)).toEqual([2])
      expect(rows[0].photoH).toBeCloseTo((186 - 10) / (3 * P), 3)
      expect(rows[0].width).toBeLessThan(186)
    })

    it('small: two leftover landscapes fill the last row at 90×68', () => {
      const rows = breakIntoRows(ph(5, L), metricsFor('small'))
      expect(rows.map((r) => r.photos.length)).toEqual([3, 2])
      expect(rows[1].photoH).toBeCloseTo((186 - 5) / (2 * L), 3)
      expect(rows[1].width).toBeCloseTo(186, 3)
    })

    it('small: three portraits before a landscape stay together instead of one being peeled off alone', () => {
      const rows = breakIntoRows([...ph(3, P), ...ph(1, L)], metricsFor('small'))
      expect(rows.map((r) => r.photos.length)).toEqual([3, 1])
    })

    it('small: a lone last photo grows to the same 78mm cap with a side comment', () => {
      const rows = breakIntoRows(ph(4, L), metricsFor('small'))
      expect(rows.map((r) => r.photos.length)).toEqual([3, 1])
      expect(rows[1].photoH).toBeCloseTo((186 - 10) / (3 * P), 3)
      expect(rows[1].wideComment).toBe(true)
    })

    it('small: a last row growing within its cap is free, so a landscape is not pulled forward to make a 2-landscape row', () => {
      // 가로·가로·가로·세로·가로: [LLL@44][PL@78], not [LL@68][LPL@52]
      const rows = breakIntoRows([...ph(3, L), { id: 'p', aspect: P }, { id: 'l', aspect: L }], metricsFor('small'))
      expect(rows.map((r) => r.photos.length)).toEqual([3, 2])
      expect(rows[0].photoH).toBeCloseTo((186 - 10) / (3 * L), 3)
    })

    it('small: 가로·가로·세로·세로·가로 → [LLP][PL], not [LL][PPL]', () => {
      const rows = breakIntoRows([...ph(2, L), ...ph(2, P), { id: 'l', aspect: L }], metricsFor('small'))
      expect(rows.map((r) => r.photos.length)).toEqual([3, 2])
      expect(rows[0].photos.map((p) => p.id)).toEqual(['pL-0', 'pL-1', 'pP-0'].map((id) => id.replace('pL', `p${L}`).replace('pP', `p${P}`)))
    })

    it('small: landscapes go three per row', () => {
      const rows = breakIntoRows(ph(6, L), metricsFor('small'))
      expect(rows.map((r) => r.photos.length)).toEqual([3, 3])
      expect(rows[0].photoH).toBeCloseTo((186 - 10) / (3 * L), 3) // 44mm
    })
  })

  describe('xlarge: every photo gets its own row', () => {
    it('a landscape fills the content width with the comment below', () => {
      const rows = breakIntoRows(ph(3, L), metricsFor('xlarge'))
      expect(rows.map((r) => r.photos.length)).toEqual([1, 1, 1])
      expect(rows[0].photoH).toBeCloseTo(186 / L, 3) // 139.5mm, 폭 186mm
      expect(rows[0].wideComment).toBe(false)
    })

    it('a portrait stands alone at 1.25x base height with a side comment', () => {
      const rows = breakIntoRows(ph(2, P), metricsFor('xlarge'))
      expect(rows.map((r) => r.photos.length)).toEqual([1, 1])
      expect(rows[0].photoH).toBeCloseTo(150 * 1.25, 3) // 187.5mm, 폭 140.6mm
      expect(rows[0].wideComment).toBe(true)
    })
  })
})
