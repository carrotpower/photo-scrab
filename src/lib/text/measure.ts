import { openFont } from './font'

export const PT_PER_MM = 72 / 25.4

export interface TextMeasurer {
  /** Advance width of `text` set at `sizePt`, in millimetres. */
  widthMm(text: string, sizePt: number): number
}

export interface FittedText {
  sizePt: number
  lines: string[]
}

/**
 * Build a measurer from raw TrueType font bytes. The same bytes and the same
 * parser (fontkit) are used by the PDF embedder, so preview and PDF agree.
 */
export function createMeasurer(fontBytes: Uint8Array): TextMeasurer {
  const font = openFont(fontBytes)
  const cache = new Map<string, number>()
  const unitsOf = (text: string): number => {
    if (text.length === 0) return 0
    let u = cache.get(text)
    if (u === undefined) {
      u = font.layout(text).advanceWidth
      cache.set(text, u)
    }
    return u
  }
  return {
    widthMm(text, sizePt) {
      return (unitsOf(text) / font.unitsPerEm) * sizePt / PT_PER_MM
    },
  }
}

const SIZE_STEP = 0.5

function* sizesDown(maxPt: number, minPt: number): Generator<number> {
  for (let s = maxPt; s >= minPt - 1e-9; s -= SIZE_STEP) yield Math.max(s, minPt)
}

/** Largest size in [minPt, maxPt] (0.5pt steps) at which `text` fits on one line, or null. */
export function fitSingleLine(
  text: string,
  maxWidthMm: number,
  maxPt: number,
  minPt: number,
  tm: TextMeasurer,
): number | null {
  for (const s of sizesDown(maxPt, minPt)) {
    if (tm.widthMm(text, s) <= maxWidthMm) return s
  }
  return null
}

/**
 * Largest size at which `text` wraps into at most `maxLines` lines of `maxWidthMm`.
 * Explicit newlines force breaks; otherwise lines break at spaces, and a word
 * wider than a line is broken between characters.
 */
export function fitLines(
  text: string,
  maxWidthMm: number,
  maxLines: number,
  maxPt: number,
  minPt: number,
  tm: TextMeasurer,
): FittedText | null {
  for (const sizePt of sizesDown(maxPt, minPt)) {
    const lines = wrap(text, maxWidthMm, sizePt, tm, maxLines)
    if (lines !== null) return { sizePt, lines }
  }
  return null
}

function wrap(text: string, maxW: number, sizePt: number, tm: TextMeasurer, maxLines: number): string[] | null {
  const out: string[] = []
  const fits = (s: string) => tm.widthMm(s, sizePt) <= maxW
  const push = (line: string): boolean => {
    out.push(line)
    return out.length <= maxLines
  }

  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(' ')) {
      const candidate = line === '' ? word : `${line} ${word}`
      if (fits(candidate)) {
        line = candidate
        continue
      }
      if (line !== '' && !push(line)) return null
      line = ''
      // Word alone on a fresh line; split it by character if still too wide.
      let rest = word
      while (rest !== '' && !fits(rest)) {
        let cut = 1
        while (cut < rest.length && fits(rest.slice(0, cut + 1))) cut++
        if (!push(rest.slice(0, cut))) return null
        rest = rest.slice(cut)
      }
      line = rest
    }
    if (!push(line)) return null
  }
  return out
}

export interface FittedOrTruncated extends FittedText {
  /** True when the text was cut to fit; the renderer must never draw outside the box. */
  truncated: boolean
}

/**
 * Like fitLines, but never fails: text that cannot fit is wrapped at minPt and
 * cut to `maxLines` lines, each guaranteed to be within `maxWidthMm`.
 */
export function fitLinesOrTruncate(
  text: string,
  maxWidthMm: number,
  maxLines: number,
  maxPt: number,
  minPt: number,
  tm: TextMeasurer,
): FittedOrTruncated {
  const fitted = fitLines(text, maxWidthMm, maxLines, maxPt, minPt, tm)
  if (fitted) return { ...fitted, truncated: false }
  const all = wrap(text, maxWidthMm, minPt, tm, Number.POSITIVE_INFINITY) ?? []
  return { sizePt: minPt, lines: all.slice(0, maxLines), truncated: true }
}

const ELLIPSIS = '…'

/** Cut `text` with an ellipsis so it fits `maxWidthMm` at `sizePt`; fitting text is returned unchanged. */
export function truncateToWidth(text: string, maxWidthMm: number, sizePt: number, tm: TextMeasurer): string {
  if (tm.widthMm(text, sizePt) <= maxWidthMm) return text
  let cut = text.length
  while (cut > 0 && tm.widthMm(text.slice(0, cut) + ELLIPSIS, sizePt) > maxWidthMm) cut--
  return text.slice(0, cut) + ELLIPSIS
}
