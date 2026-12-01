import { describe, it, expect } from 'vitest'
import { formatCaptured } from './format'

describe('formatCaptured', () => {
  it('formats naive timestamp as YYYY.MM.DD HH:mm', () => {
    expect(formatCaptured('2026-11-14T10:32:05')).toBe('2026.11.14 10:32')
  })

  it('null → empty', () => {
    expect(formatCaptured(null)).toBe('')
  })

  it('malformed string → empty', () => {
    expect(formatCaptured('2026-11-14')).toBe('')
    expect(formatCaptured('')).toBe('')
  })
})
