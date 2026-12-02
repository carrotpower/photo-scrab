import { describe, it, expect, vi } from 'vitest'
import { canShareFiles, exportFileName, isShareRememberedUnsupported, rememberShareUnsupported, shareBlockedByBrowser, shareOrDownload } from './download'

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

describe('shareOrDownload', () => {
  const blob = new Blob(['x'], { type: 'application/pdf' })

  it('opens the share sheet when the browser can share files', async () => {
    const share = vi.fn(async (_data?: ShareData) => {})
    const download = vi.fn()
    const nav = { canShare: () => true, share }
    const result = await shareOrDownload(blob, '앨범.pdf', '앨범', { nav, download })
    expect(result).toBe('shared')
    expect(download).not.toHaveBeenCalled()
    const arg = share.mock.calls[0]![0]!
    expect(arg.files?.[0]?.name).toBe('앨범.pdf')
    expect(arg.files?.[0]?.type).toBe('application/pdf')
    expect(arg.title).toBe('앨범')
  })

  it('downloads when the browser cannot share files', async () => {
    const download = vi.fn()
    expect(await shareOrDownload(blob, '앨범.pdf', '앨범', { nav: {}, download })).toBe('downloaded')
    expect(download).toHaveBeenCalledTimes(1)
  })

  it('reports a browser that has a share sheet but refuses this file', async () => {
    const download = vi.fn()
    const onShareError = vi.fn()
    expect(await shareOrDownload(blob, '앨범.pdf', '앨범', { nav: { canShare: () => false, share: vi.fn() }, download, onShareError })).toBe('fallback')
    expect(download).toHaveBeenCalledTimes(1)
    expect(onShareError).toHaveBeenCalledWith(expect.objectContaining({ name: 'CanShareFalse' }))
  })

  it('reports a cancelled share sheet without downloading', async () => {
    const share = vi.fn(async () => { throw new DOMException('cancelled', 'AbortError') })
    const download = vi.fn()
    expect(await shareOrDownload(blob, '앨범.pdf', '앨범', { nav: { canShare: () => true, share }, download })).toBe('cancelled')
    expect(download).not.toHaveBeenCalled()
  })

  it('falls back to a download when sharing fails for another reason, and says why', async () => {
    const share = vi.fn(async () => { throw new DOMException('no gesture', 'NotAllowedError') })
    const download = vi.fn()
    const onShareError = vi.fn()
    expect(await shareOrDownload(blob, '앨범.pdf', '앨범', { nav: { canShare: () => true, share }, download, onShareError })).toBe('fallback')
    expect(download).toHaveBeenCalledTimes(1)
    expect(onShareError).toHaveBeenCalledWith(expect.objectContaining({ name: 'NotAllowedError' }))
  })

  it('canShareFiles asks the browser about a file of that type', () => {
    expect(canShareFiles('application/pdf', { canShare: (d) => d?.files?.[0]?.type === 'application/pdf', share: vi.fn() })).toBe(true)
    expect(canShareFiles('application/pdf', {})).toBe(false)
  })
})

describe('share availability', () => {
  const samsung = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/31.0 Chrome/148.0.0.0 Mobile Safari/537.36'
  const chrome = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36'

  it('knows Samsung Internet refuses file sharing even though canShare says yes', () => {
    expect(shareBlockedByBrowser(samsung)).toBe(true)
    expect(shareBlockedByBrowser(chrome)).toBe(false)
  })

  it('remembers a refusal on this device so the next export downloads directly', () => {
    const store = new Map<string, string>()
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
    expect(isShareRememberedUnsupported(storage)).toBe(false)
    rememberShareUnsupported(storage)
    expect(isShareRememberedUnsupported(storage)).toBe(true)
  })

  it('treats unusable storage as "not remembered"', () => {
    const broken = { getItem: () => { throw new Error('private mode') }, setItem: () => { throw new Error('private mode') } }
    expect(isShareRememberedUnsupported(broken)).toBe(false)
    expect(() => rememberShareUnsupported(broken)).not.toThrow()
  })
})
