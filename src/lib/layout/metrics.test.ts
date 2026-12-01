import { describe, it, expect } from 'vitest'
import { metricsFor, contentWidth, bodyHeight, bodyTop, titleBox, pageNumberBox } from './metrics'

describe('metricsFor', () => {
  it('normal preset derives spec dimensions', () => {
    const m = metricsFor('normal')
    expect(m.baseRowH).toBe(65)
    expect(contentWidth(m)).toBe(186)
    expect(bodyHeight(m)).toBe(249)
    expect(bodyTop(m)).toBe(36)
    expect(titleBox(m)).toEqual({ x: 12, y: 12, w: 166, h: 18 })
    expect(pageNumberBox(m)).toEqual({ x: 178, y: 12, w: 20, h: 18 })
  })

  it('large and small presets change only baseRowH', () => {
    expect(metricsFor('large').baseRowH).toBe(85)
    expect(metricsFor('small').baseRowH).toBe(44)
    expect(metricsFor('xlarge').baseRowH).toBe(150)
    expect(metricsFor('large').commentLinePitch).toBe(10)
    expect(metricsFor('normal').commentH).toBe(20) // 10mm 간격 밑줄 2개
    expect(contentWidth(metricsFor('large'))).toBe(186)
    expect(bodyHeight(metricsFor('small'))).toBe(249)
  })
})
