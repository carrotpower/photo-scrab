const HEIC_EXT = /\.(heic|heif)$/i

export function isHeic(file: File): boolean {
  return file.type === 'image/heic' || file.type === 'image/heif' || HEIC_EXT.test(file.name)
}

/**
 * Return a blob the browser can decode. HEIC/HEIF is converted to JPEG with
 * heic2any (loaded lazily: it is browser-only and heavy). Other files pass through.
 */
export async function ensureDecodable(file: File): Promise<Blob> {
  if (!isHeic(file)) return file
  const { default: heic2any } = await import('heic2any')
  const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 })
  return Array.isArray(out) ? out[0] : out
}
