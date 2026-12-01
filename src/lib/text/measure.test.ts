import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { createMeasurer, fitSingleLine, fitLines, fitLinesOrTruncate, truncateToWidth, PT_PER_MM } from './measure'

const tm = createMeasurer(new Uint8Array(readFileSync('public/fonts/Pretendard-Regular.ttf')))

describe('createMeasurer', () => {
  it('measures width that grows with size and length', () => {
    expect(tm.widthMm('가나다', 10)).toBeGreaterThan(tm.widthMm('가나', 10))
    expect(tm.widthMm('가나다', 20)).toBeCloseTo(tm.widthMm('가나다', 10) * 2, 3)
  })

  it('a Hangul glyph at 10pt is roughly 3–4mm wide', () => {
    const w = tm.widthMm('가', 10)
    expect(w).toBeGreaterThan(2.5)
    expect(w).toBeLessThan(4)
    expect(PT_PER_MM).toBeCloseTo(2.8346, 3)
  })

  it('empty text has zero width', () => {
    expect(tm.widthMm('', 10)).toBe(0)
  })
})

describe('fitSingleLine', () => {
  it('returns maxPt when it fits, shrinks otherwise, null below minPt', () => {
    expect(fitSingleLine('경주 여행', 166, 20, 12, tm)).toBe(20)
    const long = '아주 긴 제목 '.repeat(6) // 20pt에선 넘치고 12pt에선 들어감
    const s = fitSingleLine(long, 166, 20, 12, tm)
    expect(s).not.toBeNull()
    expect(s!).toBeLessThan(20)
    expect(s!).toBeGreaterThanOrEqual(12)
    expect(tm.widthMm(long, s!)).toBeLessThanOrEqual(166)
    expect(fitSingleLine('제목 '.repeat(60), 166, 20, 12, tm)).toBeNull()
  })

  it('empty text fits at maxPt', () => {
    expect(fitSingleLine('', 166, 20, 12, tm)).toBe(20)
  })
})

describe('fitLines', () => {
  it('honors explicit newlines', () => {
    const r = fitLines('첫째 줄\n둘째 줄', 80, 2, 10, 7, tm)!
    expect(r.lines).toEqual(['첫째 줄', '둘째 줄'])
    expect(r.sizePt).toBe(10)
  })

  it('wraps at spaces when a line is too wide', () => {
    const r = fitLines('첨성대 앞에서 아이와 함께 찍은 사진', 40, 3, 10, 7, tm)!
    expect(r.lines.length).toBeGreaterThan(1)
    expect(r.lines.length).toBeLessThanOrEqual(3)
    for (const line of r.lines) expect(tm.widthMm(line, r.sizePt)).toBeLessThanOrEqual(40)
    expect(r.lines.join(' ')).toBe('첨성대 앞에서 아이와 함께 찍은 사진')
  })

  it('breaks an unbreakable long word by character', () => {
    const r = fitLines('가'.repeat(20), 40, 3, 10, 7, tm)!
    expect(r.lines.length).toBeGreaterThan(1)
    expect(r.lines.join('')).toBe('가'.repeat(20))
    for (const line of r.lines) expect(tm.widthMm(line, r.sizePt)).toBeLessThanOrEqual(40)
  })

  it('returns null when it cannot fit even at minPt', () => {
    const r2 = fitLines('가'.repeat(40), 40, 2, 10, 7, tm)
    expect(r2 === null || r2.lines.length <= 2).toBe(true)
    expect(fitLines('가'.repeat(400), 40, 2, 10, 7, tm)).toBeNull()
  })

  it('too many explicit lines → null', () => {
    expect(fitLines('a\nb\nc', 80, 2, 10, 7, tm)).toBeNull()
  })

  it('empty text → one empty line at maxPt', () => {
    expect(fitLines('', 80, 2, 10, 7, tm)).toEqual({ sizePt: 10, lines: [''] })
  })
})

describe('fitLinesOrTruncate', () => {
  it('returns the normal fit when the text fits', () => {
    const r = fitLinesOrTruncate('첨성대 앞에서', 80, 2, 10, 7, tm)
    expect(r).toEqual({ sizePt: 10, lines: ['첨성대 앞에서'], truncated: false })
  })

  it('wraps at the minimum size and cuts to the line count when it cannot fit', () => {
    const text = '첨성대 앞에서 아이와 함께 찍은 사진 '.repeat(6)
    const r = fitLinesOrTruncate(text, 53, 2, 10, 7, tm)
    expect(r.truncated).toBe(true)
    expect(r.sizePt).toBe(7)
    expect(r.lines).toHaveLength(2)
    for (const line of r.lines) expect(tm.widthMm(line, 7)).toBeLessThanOrEqual(53)
  })

  it('never draws outside the box even for an unbreakable string', () => {
    const r = fitLinesOrTruncate('가'.repeat(400), 40, 3, 10, 7, tm)
    expect(r.lines).toHaveLength(3)
    for (const line of r.lines) expect(tm.widthMm(line, 7)).toBeLessThanOrEqual(40)
  })
})

describe('truncateToWidth', () => {
  it('leaves fitting text alone', () => {
    expect(truncateToWidth('경주 여행', 166, 12, tm)).toBe('경주 여행')
  })

  it('cuts with an ellipsis so the result fits', () => {
    const long = '가'.repeat(60)
    const r = truncateToWidth(long, 166, 12, tm)
    expect(r.endsWith('…')).toBe(true)
    expect(r.length).toBeLessThan(60)
    expect(tm.widthMm(r, 12)).toBeLessThanOrEqual(166)
  })
})
