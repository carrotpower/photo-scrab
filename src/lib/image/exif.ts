import exifr from 'exifr'

const EXIF_DT = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/

/**
 * `YYYY:MM:DD HH:mm:ss` (EXIF) → naive `YYYY-MM-DDTHH:mm:ss`.
 * Anything else, including the all-zero placeholder some apps write, → null.
 */
export function parseExifDateTime(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const m = EXIF_DT.exec(raw.trim())
  if (!m) return null
  const [, y, mo, d, h, mi, s] = m
  if (y === '0000' || mo === '00' || d === '00') return null
  return `${y}-${mo}-${d}T${h}:${mi}:${s}`
}

/** Capture time from EXIF DateTimeOriginal, or null when absent or unreadable. */
export async function readCaptureTime(blob: Blob): Promise<string | null> {
  try {
    const buffer = await blob.arrayBuffer()
    const tags = (await exifr.parse(buffer, { pick: ['DateTimeOriginal'], reviveValues: false })) as
      | { DateTimeOriginal?: unknown }
      | undefined
    return parseExifDateTime(tags?.DateTimeOriginal)
  } catch {
    return null
  }
}
