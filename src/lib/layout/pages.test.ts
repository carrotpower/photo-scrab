import { describe, it, expect } from 'vitest'
import { metricsFor } from './metrics'
import type { Row } from './rows'
import { paginate } from './pages'
import { layoutAlbum } from './index'

const m = metricsFor('normal') // bodyTop 36, bodyH 249, W 186

let seq = 0
const row = (n: number, photoH: number, wide = false): Row => ({
  photos: Array.from({ length: n }, (_, i) => ({ id: `r${seq++}`, x: i * 60, w: 55 })),
  photoH,
  width: n * 60 - 5,
  wideComment: wide,
})

describe('paginate', () => {
  it('empty rows → no pages', () => {
    expect(paginate([], m)).toEqual([])
  })

  it('two 65mm rows fit one page; three do not', () => {
    expect(paginate([row(2, 65), row(2, 65)], m)).toHaveLength(1)
    const two = paginate([row(2, 65), row(2, 65), row(2, 65)], m)
    expect(two).toHaveLength(2)
    expect(two.map((p) => p.index)).toEqual([0, 1])
    expect(two[1].photos).toHaveLength(2)
  })

  it('first row starts at bodyTop and date box sits above the photo', () => {
    // Two pages so the second, half-empty one is top-aligned at base sizes.
    const [, page] = paginate([row(2, 65), row(2, 65), row(2, 65)], m)
    const p = page.photos[0]
    expect(p.dateBox.y).toBe(36)
    expect(p.dateBox.h).toBe(4)
    expect(p.photo.y).toBe(40)
    expect(p.photo.x).toBe(12)
    expect(p.photo.w).toBe(55)
    expect(p.photo.h).toBe(65)
    expect(p.commentBox.y).toBeCloseTo(p.photo.y + p.photo.h, 6)
    expect(p.commentBox.w).toBe(55)
    expect(p.sideComment).toBe(false)
    expect(page.photos[1].photo.x).toBe(12 + 60)
  })

  it('leftover space grows comment boxes up to 30mm, then is shared equally by the top, the row gaps and the bottom', () => {
    // 2줄: 사용 = 2*(4+65+20) + 6 = 184, 남음 65 → 코멘트 각 +10 (20→30, 20 소모) → 남은 45를 위·줄 사이·아래 세 곳에 15씩
    const [page] = paginate([row(2, 65), row(2, 65)], m)
    const top = page.photos[0]
    const bottom = page.photos[2]
    expect(top.dateBox.y).toBeCloseTo(36 + 15, 6)
    expect(top.commentBox.h).toBeCloseTo(30, 6)
    expect(top.commentLines).toBe(3)
    expect(bottom.commentBox.h).toBeCloseTo(30, 6)
    expect(bottom.dateBox.y).toBeCloseTo(36 + 15 + 4 + 65 + 30 + 6 + 15, 6)
    expect(bottom.commentBox.y + bottom.commentBox.h).toBeCloseTo(36 + 249 - 15, 6) // 아래에도 15mm
  })

  it('a single-page album is filled like any other page instead of hugging the top', () => {
    const [page] = paginate([row(3, 78)], m) // one short row, 102mm of 249
    expect(page.photos[0].dateBox.y).toBeGreaterThan(36)
    expect(page.photos[0].commentBox.h).toBeCloseTo(30, 6)
  })

  it('the last of several pages, when less than half full, is top-aligned with base sizes', () => {
    const pages = paginate([row(2, 65), row(2, 65), row(2, 65)], m)
    const last = pages[1].photos[0]
    expect(last.dateBox.y).toBe(36)
    expect(last.commentBox.h).toBe(20)
    expect(last.commentLines).toBe(2)
  })

  it('wide-comment row puts the comment beside the photo spanning its height', () => {
    const [page] = paginate([row(1, 65, true), row(2, 65)], m)
    const p = page.photos[0]
    expect(p.sideComment).toBe(true)
    expect(p.commentLines).toBe(6) // 65mm ÷ 10mm 고정 간격 → 6줄
    expect(p.commentBox.x).toBeCloseTo(p.photo.x + p.photo.w + 5, 6)
    expect(p.commentBox.w).toBeCloseTo(186 - p.photo.w - 5, 6)
    expect(p.commentBox.y).toBeCloseTo(p.photo.y, 6)
    expect(p.commentBox.h).toBeCloseTo(p.photo.h, 6)
  })

  it('a single row taller than the body still gets placed on its own page', () => {
    const pages = paginate([row(2, 300), row(2, 65)], m)
    expect(pages).toHaveLength(2)
    expect(pages[0].photos).toHaveLength(2)
  })
})

describe('layoutAlbum', () => {
  it('composes rows and pages', () => {
    const pages = layoutAlbum([{ id: 'a', aspect: 4 / 3 }, { id: 'b', aspect: 3 / 4 }], 'normal')
    expect(pages).toHaveLength(1)
    expect(pages[0].photos.map((p) => p.id)).toEqual(['a', 'b'])
    // 마지막 줄: 가로1+세로1은 꽉 찬 높이 86.9mm가 보통의 상한이라 폭을 채운다
    expect(pages[0].photos[0].photo.h).toBeCloseTo((186 - 5) / (4 / 3 + 3 / 4), 3)
    expect(pages[0].photos[1].photo.x + pages[0].photos[1].photo.w).toBeCloseTo(12 + 186, 3)
  })

  it('empty album → no pages', () => {
    expect(layoutAlbum([], 'normal')).toEqual([])
  })

  it('comment lines follow a fixed 10mm pitch, but a side box stops at sideCommentMaxLines', () => {
    const [page] = layoutAlbum(Array.from({ length: 4 }, (_, i) => ({ id: `l${i}`, aspect: 4 / 3 })), 'large')
    const p = page.photos[0]
    expect(p.sideComment).toBe(true)
    expect(p.commentBox.h).toBeCloseTo(85 * 1.25, 3)
    expect(p.commentLines).toBe(8) // 106mm would fit 10 lines; capped at 8 so the box is not a wall of rules
    const [, second] = paginate([row(2, 65), row(2, 65), row(2, 65)], metricsFor('normal')) // top-aligned last page keeps 20mm boxes
    expect(second.photos.every((q) => q.commentLines === 2)).toBe(true)
  })

  it('xlarge puts one photo on each page', () => {
    const pages = layoutAlbum([{ id: 'a', aspect: 4 / 3 }, { id: 'b', aspect: 3 / 4 }, { id: 'c', aspect: 4 / 3 }], 'xlarge')
    expect(pages.map((p) => p.photos.length)).toEqual([1, 1, 1])
    expect(pages[1].photos[0].photo.h).toBeLessThanOrEqual(249)
    expect(pages[1].photos[0].sideComment).toBe(true)
    expect(pages[1].photos[0].commentLines).toBe(8) // 188mm tall box, still 8 lines
  })
})

describe('보통: landscape + portrait rows', () => {
  it('the last 가로1+세로1 row is the same size as the one above it (116×87, 65×87)', () => {
    const pages = layoutAlbum([4 / 3, 3 / 4, 4 / 3, 3 / 4].map((aspect, i) => ({ id: `${i}`, aspect })), 'normal')
    expect(pages).toHaveLength(1)
    const [a, b, c, d] = pages[0].photos
    expect(c.photo.w).toBeCloseTo(a.photo.w, 3)
    expect(c.photo.h).toBeCloseTo(a.photo.h, 3)
    expect(d.photo.w).toBeCloseTo(b.photo.w, 3)
    expect(a.photo.h).toBeCloseTo((186 - 5) / (4 / 3 + 3 / 4), 3)
    expect(d.photo.x + d.photo.w).toBeCloseTo(12 + 186, 3) // justified to the right margin
  })

  it('two leftover portraits still stop at 65×87 and stay left-aligned', () => {
    const pages = layoutAlbum([4 / 3, 4 / 3, 3 / 4, 3 / 4].map((aspect, i) => ({ id: `${i}`, aspect })), 'normal')
    const [, , c, d] = pages[0].photos
    expect(c.photo.h).toBeCloseTo((186 - 5) / (4 / 3 + 3 / 4), 3)
    expect(d.photo.x + d.photo.w).toBeLessThan(12 + 186 - 20)
  })
})

describe('a page that holds a single photo', () => {
  it('grows a lone portrait to 1.6× base height while keeping a 40mm side comment, and centres it', () => {
    const pages = layoutAlbum(Array.from({ length: 3 }, (_, i) => ({ id: `p${i}`, aspect: 3 / 4 })), 'large')
    expect(pages).toHaveLength(2)
    const lone = pages[1].photos[0]
    expect(lone.photo.h).toBeCloseTo(85 * 1.6, 3)
    expect(lone.photo.w).toBeCloseTo(85 * 1.6 * 0.75, 3)
    expect(lone.sideComment).toBe(true)
    expect(lone.commentBox.w).toBeCloseTo(186 - 85 * 1.6 * 0.75 - 5, 3)
    expect(lone.dateBox.y).toBeGreaterThan(36) // tall enough to be centred, not top-aligned
  })

  it('leaves a lone landscape alone when growing would squeeze the side comment under 40mm', () => {
    const pages = layoutAlbum(Array.from({ length: 3 }, (_, i) => ({ id: `l${i}`, aspect: 4 / 3 })), 'large')
    expect(pages).toHaveLength(2)
    const lone = pages[1].photos[0]
    expect(lone.photo.h).toBeCloseTo(85 * 1.25, 3)
  })
})

describe('a page made only of side-comment rows', () => {
  it('large landscape + portrait: the portrait takes the leftover height, the landscape stays (its side comment is already at the limit)', () => {
    const pages = layoutAlbum([{ id: 'l', aspect: 4 / 3 }, { id: 'p', aspect: 3 / 4 }], 'large')
    expect(pages).toHaveLength(1)
    const [l, p] = pages[0].photos
    expect(l.photo.h).toBeCloseTo(85 * 1.25, 3) // 142×106
    // body 249 − two date bands 8 − row gap 6 − landscape 106.25 = 128.75mm
    expect(p.photo.h).toBeCloseTo(249 - 8 - 6 - 85 * 1.25, 3)
    expect(p.photo.w).toBeCloseTo((249 - 8 - 6 - 85 * 1.25) * 0.75, 3) // ≈ 97mm
    expect(p.sideComment).toBe(true)
    expect(p.dateBox.y + p.dateBox.h + p.photo.h).toBeCloseTo(36 + 249, 3) // the page is exactly full
  })

  it('large: landscape, portrait, portrait, landscape → two pages of two, nobody stranded alone', () => {
    const pages = layoutAlbum([{ id: 'a', aspect: 4 / 3 }, { id: 'b', aspect: 3 / 4 }, { id: 'c', aspect: 3 / 4 }, { id: 'd', aspect: 4 / 3 }], 'large')
    expect(pages.map((pg) => pg.photos.map((p) => p.id))).toEqual([['a', 'b'], ['c', 'd']])
    expect(pages[0].photos[1].photo.h).toBeCloseTo(249 - 8 - 6 - 85 * 1.25, 3) // the portrait below the landscape grows
    expect(pages[1].photos[0].photo.h).toBeCloseTo(249 - 8 - 6 - 85 * 1.25, 3) // and so does the one above
  })

  it('large: two portraits sit side by side (91×121, comments below) on a page of their own', () => {
    const pages = layoutAlbum([{ id: 'a', aspect: 3 / 4 }, { id: 'b', aspect: 3 / 4 }], 'large')
    expect(pages).toHaveLength(1)
    const [a, b] = pages[0].photos
    expect(a.photo.y).toBeCloseTo(b.photo.y, 3)
    expect(a.photo.h).toBeCloseTo((186 - 5) / 1.5, 3)
    expect(a.sideComment).toBe(false)
    expect(b.photo.x).toBeGreaterThan(a.photo.x + a.photo.w)
  })

  it('large: portrait, portrait, landscape, portrait → a side-by-side page, then a stacked page', () => {
    const pages = layoutAlbum([{ id: 'a', aspect: 3 / 4 }, { id: 'b', aspect: 3 / 4 }, { id: 'c', aspect: 4 / 3 }, { id: 'd', aspect: 3 / 4 }], 'large')
    expect(pages.map((pg) => pg.photos.map((p) => p.id))).toEqual([['a', 'b'], ['c', 'd']])
    expect(pages[1].photos[1].sideComment).toBe(true)
    expect(pages[1].photos[1].photo.h).toBeCloseTo(249 - 8 - 6 - 85 * 1.25, 3)
  })

  it('growth never exceeds 1.6× base height even with room to spare', () => {
    const pages = layoutAlbum([{ id: 'p', aspect: 3 / 4 }, { id: 'q', aspect: 1 / 2 }], 'xlarge')
    for (const page of pages) for (const ph of page.photos) expect(ph.photo.h).toBeLessThanOrEqual(150 * 1.6 + 1e-6)
  })

  it('a page that also has a below-comment row leaves its side-comment row at the engine height', () => {
    // normal: two landscapes (comment below) + one lone portrait (side comment)
    const pages = layoutAlbum([{ id: 'a', aspect: 4 / 3 }, { id: 'b', aspect: 4 / 3 }, { id: 'c', aspect: 3 / 4 }], 'normal')
    expect(pages).toHaveLength(1)
    const lone = pages[0].photos.find((ph) => ph.id === 'c')!
    expect(lone.sideComment).toBe(true)
    expect(lone.photo.h).toBeCloseTo((186 - 5) / (4 / 3 + 3 / 4), 3) // 보통의 1장 줄 상한 86.9mm, 더 키우지 않음
  })
})

describe('a page that holds a single photo (landscape)', () => {
  it('still leaves a lone landscape alone', () => {
    const pages = layoutAlbum(Array.from({ length: 3 }, (_, i) => ({ id: `l${i}`, aspect: 4 / 3 })), 'large')
    expect(pages).toHaveLength(2)
    const lone = pages[1].photos[0]
    expect(lone.photo.h).toBeCloseTo(85 * 1.25, 3)
  })
})

describe('binding moves the photos with the gutter', () => {
  it('double-sided: page 1 starts after the 20mm spine margin, page 2 starts at 12mm and ends 20mm before the edge', () => {
    // 보통 landscapes: 2 per row, 2 rows per page → 4 per page; 8 photos = 2 pages
    const pages = layoutAlbum(Array.from({ length: 8 }, (_, i) => ({ id: `l${i}`, aspect: 4 / 3 })), 'normal', 'double')
    expect(pages).toHaveLength(2)
    const first = pages[0].photos[0], last0 = pages[0].photos[1]
    expect(first.photo.x).toBeCloseTo(20, 3)
    expect(last0.photo.x + last0.photo.w).toBeCloseTo(210 - 12, 3)
    const p2first = pages[1].photos[0], p2last = pages[1].photos[1]
    expect(p2first.photo.x).toBeCloseTo(12, 3)
    expect(p2last.photo.x + p2last.photo.w).toBeCloseTo(210 - 20, 3)
    // rows are built for the 178mm content width
    expect(last0.photo.x + last0.photo.w - first.photo.x).toBeCloseTo(178, 3)
  })

  it('a side comment keeps its width inside the narrower content area', () => {
    const pages = layoutAlbum([{ id: 'p', aspect: 3 / 4 }], 'large', 'single')
    const lone = pages[0].photos[0]
    expect(lone.photo.x).toBeCloseTo(20, 3)
    expect(lone.commentBox.x + lone.commentBox.w).toBeCloseTo(210 - 12, 3)
  })
})
