import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { createMeasurer } from '@/lib/text/measure'
import { checkComment, checkTitle, fromDatetimeLocal, overflowingIds, toDatetimeLocal } from './commentFit'
import type { Page } from '@/lib/layout'

const tm = createMeasurer(new Uint8Array(readFileSync('public/fonts/Pretendard-Regular.ttf')))
const box = { x: 0, y: 0, w: 80, h: 18 }

describe('checkComment', () => {
  it('accepts short text at full size', () => {
    expect(checkComment('첨성대 앞에서', box, 2, tm)).toEqual({ fits: true, sizePt: 10, shrunk: false })
  })

  it('reports shrinking when the text needs a smaller size', () => {
    const r = checkComment('가'.repeat(60), box, 2, tm) // 10pt면 3줄, 8.5pt쯤이면 2줄
    expect(r.fits).toBe(true)
    expect(r.shrunk).toBe(true)
    expect(r.sizePt).toBeLessThan(10)
  })

  it('rejects text that cannot fit even at the minimum size', () => {
    const r = checkComment('가'.repeat(200), box, 2, tm)
    expect(r.fits).toBe(false)
  })

  it('without a measurer, accepts anything up to a generous length', () => {
    expect(checkComment('무엇이든', box, 2, null).fits).toBe(true)
    expect(checkComment('가'.repeat(500), box, 2, null).fits).toBe(false)
  })
})

describe('datetime-local conversion', () => {
  it('drops seconds for the input and restores them on the way back', () => {
    expect(toDatetimeLocal('2026-11-14T10:32:05')).toBe('2026-11-14T10:32')
    expect(fromDatetimeLocal('2026-11-14T10:32')).toBe('2026-11-14T10:32:00')
  })

  it('maps empty/null both ways', () => {
    expect(toDatetimeLocal(null)).toBe('')
    expect(fromDatetimeLocal('')).toBeNull()
  })

  it('keeps seconds if the browser supplies them', () => {
    expect(fromDatetimeLocal('2026-11-14T10:32:07')).toBe('2026-11-14T10:32:07')
  })
})

describe('checkTitle', () => {
  it('accepts a short title', () => {
    expect(checkTitle('경주 여행', tm)).toEqual({ fits: true, sizePt: 20, shrunk: false })
  })

  it('shrinks a long title and rejects one that overflows even at 12pt', () => {
    // centred title box is 146mm: ~34 Korean glyphs at 12pt
    expect(checkTitle('가'.repeat(30), tm).shrunk).toBe(true)
    expect(checkTitle('가'.repeat(30), tm).fits).toBe(true)
    expect(checkTitle('가'.repeat(40), tm).fits).toBe(false)
  })

  it('with a binding gutter the title box is 8mm narrower, so a title that just fits may no longer fit', () => {
    // 12pt '가' is 3.66mm: 146mm fits 39 glyphs, 138mm fits 37
    expect(checkTitle('가'.repeat(38), tm).fits).toBe(true)
    expect(checkTitle('가'.repeat(38), tm, 'double').fits).toBe(false)
  })

  it('without a measurer, accepts up to a coarse length', () => {
    expect(checkTitle('가'.repeat(34), null).fits).toBe(true)
    expect(checkTitle('가'.repeat(35), null).fits).toBe(false)
  })

})

describe('overflowingIds', () => {
  const placed = (id: string, w: number, lines: number) => ({
    id,
    photo: { x: 0, y: 0, w, h: 10 },
    dateBox: { x: 0, y: 0, w, h: 4 },
    commentBox: { x: 0, y: 10, w, h: 20 },
    commentLines: lines,
    sideComment: false,
  })
  const pages: Page[] = [{ index: 0, photos: [placed('a', 80, 2), placed('b', 20, 1)] }]

  it('lists only the photos whose comment no longer fits its box', () => {
    const comments = { a: '첨성대 앞에서', b: '첨성대 앞에서 아이와 함께 오래 걸었다' }
    expect(overflowingIds(pages, comments, tm)).toEqual(['b'])
  })

  it('ignores empty comments and reports nothing without a measurer', () => {
    expect(overflowingIds(pages, { a: '', b: '' }, tm)).toEqual([])
    expect(overflowingIds(pages, { b: '가'.repeat(100) }, null)).toEqual([])
  })
})
