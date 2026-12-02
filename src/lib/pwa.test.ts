import { describe, it, expect } from 'vitest'
import { isHomeRoute, updateOutcome } from './pwaUpdate'

describe('isHomeRoute', () => {
  it('is true for the album list and false inside an album', () => {
    expect(isHomeRoute('')).toBe(true)
    expect(isHomeRoute('#/')).toBe(true)
    expect(isHomeRoute('#')).toBe(true)
    expect(isHomeRoute('#/album/abc')).toBe(false)
  })
})

describe('updateOutcome', () => {
  it('reports a new worker when one is installing or waiting after the check', () => {
    expect(updateOutcome({ installing: {}, waiting: null })).toBe('updating')
    expect(updateOutcome({ installing: null, waiting: {} })).toBe('updating')
  })
  it('reports nothing new when no worker appeared', () => {
    expect(updateOutcome({ installing: null, waiting: null })).toBe('none')
  })
})
