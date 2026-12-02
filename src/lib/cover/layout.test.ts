import { describe, it, expect } from 'vitest'
import { metricsFor } from '@/lib/layout'
import { coverLayout } from './layout'

describe('coverLayout', () => {
  it('with a landscape photo: the photo fills the 146mm-wide area, centred, and the text block sits below it', () => {
    const c = coverLayout(metricsFor('normal'), 4 / 3)
    expect(c.photo).not.toBeNull()
    expect(c.photo!.w).toBeCloseTo(146, 3)
    expect(c.photo!.h).toBeCloseTo(146 * 0.75, 3) // 109.5 ≤ 130
    expect(c.photo!.x).toBeCloseTo(12 + (186 - 146) / 2, 3) // centred on the content area
    expect(c.photo!.y + c.photo!.h).toBeLessThanOrEqual(c.title.y)
    expect(c.title.y).toBeGreaterThan(c.photo!.y)
    expect(c.period.y).toBeGreaterThan(c.title.y)
    expect(c.line.y).toBeGreaterThan(c.period.y)
  })

  it('a portrait photo is limited by the 130mm area height and centred horizontally', () => {
    const c = coverLayout(metricsFor('normal'), 3 / 4)
    expect(c.photo!.h).toBeCloseTo(130, 3)
    expect(c.photo!.w).toBeCloseTo(130 * 0.75, 3)
    expect(c.photo!.x + c.photo!.w / 2).toBeCloseTo(105, 3) // page centre
  })

  it('without a photo the text block moves up to the middle of the page', () => {
    const withPhoto = coverLayout(metricsFor('normal'), 4 / 3)
    const c = coverLayout(metricsFor('normal'), null)
    expect(c.photo).toBeNull()
    expect(c.title.y).toBeLessThan(withPhoto.title.y)
    // the three-line block (title, period, line) is centred on the page
    expect((c.title.y + c.line.y + c.line.h) / 2).toBeCloseTo(297 / 2, 3)
  })

  it('follows the binding gutter of page 1 (left spine margin)', () => {
    const c = coverLayout(metricsFor('normal', 'double'), 4 / 3)
    // content 178 wide starting at 20; the photo area is 40mm narrower than the content
    expect(c.photo!.w).toBeCloseTo(138, 3)
    expect(c.photo!.x + c.photo!.w / 2).toBeCloseTo(20 + 178 / 2, 3)
    expect(c.title.x).toBeCloseTo(20 + 20, 3)
    expect(c.title.w).toBeCloseTo(138, 3)
  })
})
