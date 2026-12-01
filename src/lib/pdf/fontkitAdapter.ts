import type { PDFDocument } from 'pdf-lib'
import { openFont } from '@/lib/text/font'

type PdfLibFontkit = Parameters<PDFDocument['registerFontkit']>[0]
type PdfLibFont = ReturnType<PdfLibFontkit['create']>

/**
 * pdf-lib was written against fontkit 1.x, whose subsets expose
 * `encodeStream()`. Its bundled fork (@pdf-lib/fontkit) drops most glyphs of
 * Pretendard when subsetting, so we feed pdf-lib the maintained fontkit 3.x
 * instead and shim the one method that changed: `encode()` → `encodeStream()`.
 */
export function createPdfLibFontkit(): PdfLibFontkit {
  return {
    create(bytes: Uint8Array): PdfLibFont {
      const font = openFont(bytes)
      const createSubset = font.createSubset.bind(font)
      const patched = font as unknown as { createSubset(): unknown }
      patched.createSubset = () => {
        const subset = createSubset()
        return Object.assign(subset, {
          encodeStream: () => {
            const handlers: Record<string, ((arg?: unknown) => void) | undefined> = {}
            const stream = {
              on(event: string, cb: (arg?: unknown) => void) {
                handlers[event] = cb
                return stream
              },
            }
            queueMicrotask(() => {
              try {
                handlers.data?.(subset.encode())
                handlers.end?.()
              } catch (err) {
                handlers.error?.(err)
              }
            })
            return stream
          },
        })
      }
      return font as unknown as PdfLibFont
    },
  }
}

export const pdfLibFontkit: PdfLibFontkit = createPdfLibFontkit()
