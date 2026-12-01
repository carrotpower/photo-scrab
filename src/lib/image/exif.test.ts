import { describe, it, expect } from 'vitest'
import { encode } from 'jpeg-js'
import { parseExifDateTime, readCaptureTime } from './exif'

/** Build a tiny JPEG whose APP1 segment carries only Exif.DateTimeOriginal. */
function jpegWithDateTimeOriginal(value: string): Uint8Array<ArrayBuffer> {
  const ascii = new TextEncoder().encode(value + '\0')
  // TIFF (little-endian): header(8) + IFD0(2 + 12 + 4) + ExifIFD(2 + 12 + 4) + string
  const tiff = new Uint8Array(8 + 18 + 18 + ascii.length)
  const dv = new DataView(tiff.buffer)
  tiff.set([0x49, 0x49, 0x2a, 0x00], 0) // 'II', 42
  dv.setUint32(4, 8, true) // IFD0 offset
  // IFD0: one entry → ExifIFD pointer
  dv.setUint16(8, 1, true)
  dv.setUint16(10, 0x8769, true)
  dv.setUint16(12, 4, true) // LONG
  dv.setUint32(14, 1, true)
  dv.setUint32(18, 26, true) // ExifIFD offset
  dv.setUint32(22, 0, true) // next IFD
  // ExifIFD at 26: one entry → DateTimeOriginal
  dv.setUint16(26, 1, true)
  dv.setUint16(28, 0x9003, true)
  dv.setUint16(30, 2, true) // ASCII
  dv.setUint32(32, ascii.length, true)
  dv.setUint32(36, 44, true) // string offset
  dv.setUint32(40, 0, true)
  tiff.set(ascii, 44)

  const exifHeader = new TextEncoder().encode('Exif\0\0')
  const app1Len = 2 + exifHeader.length + tiff.length
  const app1 = new Uint8Array(4 + exifHeader.length + tiff.length)
  app1.set([0xff, 0xe1, app1Len >> 8, app1Len & 0xff], 0)
  app1.set(exifHeader, 4)
  app1.set(tiff, 4 + exifHeader.length)

  const base = encode({ data: Buffer.alloc(4, 128), width: 1, height: 1 }, 80).data
  const out = new Uint8Array(2 + app1.length + base.length - 2)
  out.set([0xff, 0xd8], 0)
  out.set(app1, 2)
  out.set(base.subarray(2), 2 + app1.length)
  return out
}

describe('parseExifDateTime', () => {
  it('parses EXIF date', () => {
    expect(parseExifDateTime('2026:11:14 10:32:05')).toBe('2026-11-14T10:32:05')
  })

  it('rejects garbage', () => {
    for (const v of ['0000:00:00 00:00:00', '', undefined, null, 12345, '2026-11-14', '    :  :     :  :  ']) {
      expect(parseExifDateTime(v)).toBeNull()
    }
  })
})

describe('readCaptureTime', () => {
  it('returns null for a blob without EXIF', async () => {
    expect(await readCaptureTime(new Blob([new Uint8Array(100)]))).toBeNull()
  })

  it('reads DateTimeOriginal from a JPEG APP1 segment', async () => {
    const blob = new Blob([jpegWithDateTimeOriginal('2026:11:14 10:32:05')], { type: 'image/jpeg' })
    expect(await readCaptureTime(blob)).toBe('2026-11-14T10:32:05')
  })

  it('treats a zeroed DateTimeOriginal as unknown', async () => {
    const blob = new Blob([jpegWithDateTimeOriginal('0000:00:00 00:00:00')], { type: 'image/jpeg' })
    expect(await readCaptureTime(blob)).toBeNull()
  })
})
