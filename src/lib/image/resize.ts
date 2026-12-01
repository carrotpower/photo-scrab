/** Largest size with the same aspect whose long side is ≤ maxLong; never upscales. */
export function fitWithin(width: number, height: number, maxLong: number): { width: number; height: number } {
  const long = Math.max(width, height)
  if (long <= maxLong) return { width, height }
  const scale = maxLong / long
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/**
 * Decode an image in the browser and re-encode it as a JPEG whose long side is
 * ≤ maxLong. Modern browsers apply EXIF orientation while decoding `<img>`, so
 * the output is upright and carries no orientation tag.
 */
export async function decodeAndResize(
  blob: Blob,
  maxLong: number,
  quality: number,
): Promise<{ blob: Blob; width: number; height: number }> {
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight, maxLong)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('canvas 2d context unavailable')
    ctx.drawImage(img, 0, 0, width, height)
    const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!out) throw new Error('canvas.toBlob failed')
    return { blob: out, width, height }
  } finally {
    URL.revokeObjectURL(url)
  }
}
