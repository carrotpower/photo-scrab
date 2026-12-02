import { describe, it, expect } from 'vitest'
import { formatBuildTime } from './version'

describe('formatBuildTime', () => {
  it('shows the build moment in Korean time as 월.일 시:분', () => {
    expect(formatBuildTime('2026-12-02T04:10:00Z')).toBe('12.02 13:10')
    expect(formatBuildTime('2026-01-05T15:05:00Z')).toBe('01.06 00:05')
  })

  it('returns an empty string for an unreadable stamp', () => {
    expect(formatBuildTime('')).toBe('')
    expect(formatBuildTime('nope')).toBe('')
  })
})
