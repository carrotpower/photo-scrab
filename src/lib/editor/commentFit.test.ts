import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { createMeasurer } from '@/lib/text/measure'
import { checkComment, fromDatetimeLocal, toDatetimeLocal } from './commentFit'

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
