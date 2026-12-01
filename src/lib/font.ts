import { createMeasurer, type TextMeasurer } from '@/lib/text/measure'

export const FONT_URL = `${import.meta.env.BASE_URL}fonts/Pretendard-Regular.ttf`

let bytesPromise: Promise<Uint8Array> | null = null
let measurerPromise: Promise<TextMeasurer> | null = null

/** The TTF the PDF embeds, fetched once and cached for the session (and by the PWA cache). */
export function loadFontBytes(): Promise<Uint8Array> {
  if (!bytesPromise) {
    bytesPromise = fetch(FONT_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`font download failed: ${r.status}`)
        return r.arrayBuffer()
      })
      .then((b) => new Uint8Array(b))
      .catch((err) => {
        bytesPromise = null
        throw err
      })
  }
  return bytesPromise
}

/** A measurer over the same bytes, so preview text fits exactly as the PDF will. */
export function loadMeasurer(): Promise<TextMeasurer> {
  if (!measurerPromise) {
    measurerPromise = loadFontBytes()
      .then(createMeasurer)
      .catch((err) => {
        measurerPromise = null
        throw err
      })
  }
  return measurerPromise
}
