import type { ImportedPhoto } from '@/lib/model/types'
import { readCaptureTime } from './exif'
import { ensureDecodable, isHeic } from './heic'
import { decodeAndResize } from './resize'

export const PRINT_LONG_SIDE = 2000
export const PRINT_QUALITY = 0.85
export const THUMB_LONG_SIDE = 400
export const THUMB_QUALITY = 0.8

const SUPPORTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])

export function isSupportedImage(file: File): boolean {
  return SUPPORTED_TYPES.has(file.type) || isHeic(file)
}

export interface ImportProgress {
  done: number
  total: number
  currentName: string
}

export interface ImportResult {
  photos: ImportedPhoto[]
  skipped: string[]
}

/**
 * Turn the user's selection into stored-size photos, one file at a time to
 * keep memory flat on phones. Unsupported or broken files are skipped by name.
 */
export async function importFiles(
  files: File[],
  onProgress?: (p: ImportProgress) => void,
): Promise<ImportResult> {
  const photos: ImportedPhoto[] = []
  const skipped: string[] = []
  const total = files.length

  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    onProgress?.({ done: i, total, currentName: file.name })
    if (!isSupportedImage(file)) {
      skipped.push(file.name)
      continue
    }
    try {
      const capturedAt = await readCaptureTime(file) // before HEIC conversion drops metadata
      const decodable = await ensureDecodable(file)
      const print = await decodeAndResize(decodable, PRINT_LONG_SIDE, PRINT_QUALITY)
      const thumb = await decodeAndResize(decodable, THUMB_LONG_SIDE, THUMB_QUALITY)
      photos.push({
        printBlob: print.blob,
        thumbBlob: thumb.blob,
        width: print.width,
        height: print.height,
        capturedAt,
        originalName: file.name,
      })
    } catch {
      skipped.push(file.name)
    }
  }
  onProgress?.({ done: total, total, currentName: '' })
  return { photos, skipped }
}
