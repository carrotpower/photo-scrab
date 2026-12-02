import { describe, it, expect } from 'vitest'
import { autoPeriod } from './period'

describe('autoPeriod', () => {
  it('is empty when no photo has a date', () => {
    expect(autoPeriod([{ capturedAt: null }, { capturedAt: null }])).toBe('')
    expect(autoPeriod([])).toBe('')
  })

  it('a single day is written once', () => {
    expect(autoPeriod([{ capturedAt: '2026-11-14T09:12:00' }, { capturedAt: '2026-11-14T18:00:00' }, { capturedAt: null }])).toBe('2026.11.14')
  })

  it('a range within one year repeats only month and day', () => {
    expect(autoPeriod([{ capturedAt: '2026-11-20T09:00:00' }, { capturedAt: '2026-11-14T09:00:00' }])).toBe('2026.11.14 – 11.20')
  })

  it('a range across years writes both years', () => {
    expect(autoPeriod([{ capturedAt: '2026-12-30T09:00:00' }, { capturedAt: '2027-01-02T09:00:00' }])).toBe('2026.12.30 – 2027.01.02')
  })
})
