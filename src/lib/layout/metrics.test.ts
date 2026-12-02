import { describe, it, expect } from 'vitest'
import { metricsFor, contentWidth, bodyHeight, bodyTop, titleBox, pageNumberBox } from './metrics'

describe('metricsFor', () => {
  it('normal preset derives spec dimensions', () => {
    const m = metricsFor('normal')
    expect(m.baseRowH).toBe(65)
    expect(contentWidth(m)).toBe(186)
    expect(bodyHeight(m)).toBe(249)
    expect(bodyTop(m)).toBe(36)
    // title is centred on the page: the same 20mm is left free on both sides as the page number uses on the right
    expect(titleBox(m)).toEqual({ x: 32, y: 12, w: 146, h: 18 })
    expect(pageNumberBox(m)).toEqual({ x: 178, y: 12, w: 20, h: 18 })
  })

  it('large and small presets change only baseRowH', () => {
    expect(metricsFor('large').baseRowH).toBe(85)
    expect(metricsFor('small').baseRowH).toBe(44)
    expect(metricsFor('xlarge').baseRowH).toBe(150)
    expect(metricsFor('large').commentLinePitch).toBe(10)
    expect(metricsFor('xlarge').sideCommentMaxLines).toBe(8)
    expect(['small', 'normal', 'large', 'xlarge'].map((p) => metricsFor(p as never).maxPerRow)).toEqual([3, 3, 2, 1])
    expect(['small', 'normal', 'large', 'xlarge'].map((p) => metricsFor(p as never).pairByPosition)).toEqual([false, false, true, false])
    expect(['small', 'normal', 'large', 'xlarge'].map((p) => metricsFor(p as never).maxMixedPerRow)).toEqual([3, 2, 1, 1])
    expect(metricsFor('large').lonePageStretch).toBe(1.6)
    expect(metricsFor('large').minSideCommentW).toBe(40)
    expect(metricsFor('normal').commentH).toBe(20) // 10mm 간격 밑줄 2개
    expect(contentWidth(metricsFor('large'))).toBe(186)
    expect(bodyHeight(metricsFor('small'))).toBe(249)
  })
})
