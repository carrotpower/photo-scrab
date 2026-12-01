import * as fontkit from 'fontkit'

export type { Font } from 'fontkit'

/**
 * Parse a single-face font (TTF/OTF) from raw bytes. fontkit's runtime accepts
 * any Uint8Array; its type definitions still say Buffer, hence the cast.
 */
export function openFont(bytes: Uint8Array): fontkit.Font {
  return fontkit.create(bytes as unknown as Buffer) as fontkit.Font
}
