import { describe, it, expect } from 'vitest'
import { exportFileName } from './download'

describe('exportFileName', () => {
  it('uses the title with the extension', () => {
    expect(exportFileName('경주 여행', 'pdf')).toBe('경주 여행.pdf')
    expect(exportFileName('경주 여행', 'album.zip')).toBe('경주 여행.album.zip')
  })

  it('falls back to 앨범 when the title is blank', () => {
    expect(exportFileName('', 'pdf')).toBe('앨범.pdf')
    expect(exportFileName('   ', 'pdf')).toBe('앨범.pdf')
  })

  it('strips characters that are invalid in file names', () => {
    expect(exportFileName('2026/11: 경주*여행?', 'pdf')).toBe('2026-11- 경주-여행-.pdf')
    expect(exportFileName('a<b>c"d|e\\f', 'pdf')).toBe('a-b-c-d-e-f.pdf')
  })

  it('trims very long titles', () => {
    expect(exportFileName('가'.repeat(200), 'pdf')).toBe('가'.repeat(80) + '.pdf')
  })
})
