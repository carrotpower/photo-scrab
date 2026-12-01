import { describe, it, expect } from 'vitest'
import { isSupportedImage } from './import'
import { isHeic } from './heic'

const f = (name: string, type: string) => new File([], name, { type })

describe('isSupportedImage', () => {
  it('accepts jpeg/png/webp/heic and rejects video/text', () => {
    expect(isSupportedImage(f('a.jpg', 'image/jpeg'))).toBe(true)
    expect(isSupportedImage(f('a.png', 'image/png'))).toBe(true)
    expect(isSupportedImage(f('a.webp', 'image/webp'))).toBe(true)
    expect(isSupportedImage(f('a.heic', 'image/heic'))).toBe(true)
    expect(isSupportedImage(f('a.HEIC', ''))).toBe(true)
    expect(isSupportedImage(f('a.heif', ''))).toBe(true)
    expect(isSupportedImage(f('a.mp4', 'video/mp4'))).toBe(false)
    expect(isSupportedImage(f('a.txt', 'text/plain'))).toBe(false)
    expect(isSupportedImage(f('a.gif', 'image/gif'))).toBe(false)
  })
})

describe('isHeic', () => {
  it('detects by mime or extension', () => {
    expect(isHeic(f('x.heic', 'image/heic'))).toBe(true)
    expect(isHeic(f('x.HEIF', ''))).toBe(true)
    expect(isHeic(f('x.jpg', 'image/jpeg'))).toBe(false)
  })
})
