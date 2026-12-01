import { metricsFor, titleBox, type Box } from '@/lib/layout'
import { COMMENT_INSET, COMMENT_PT, TITLE_PT } from '@/lib/text/typography'
import { fitLines, fitSingleLine, type TextMeasurer } from '@/lib/text/measure'

export interface CommentCheck {
  fits: boolean
  sizePt: number
  /** True when the text only fits below the full 10pt. */
  shrunk: boolean
}

/** Rough per-line character budget used only while the font is still loading. */
const FALLBACK_CHARS_PER_LINE = 60

/**
 * Would this comment fit its box on the page? The editor rejects keystrokes
 * that make it stop fitting, instead of a blind character limit.
 */
export function checkComment(text: string, box: Box, lines: number, tm: TextMeasurer | null): CommentCheck {
  if (!tm) {
    return { fits: text.length <= FALLBACK_CHARS_PER_LINE * lines, sizePt: COMMENT_PT.max, shrunk: false }
  }
  const fitted = fitLines(text, box.w - 2 * COMMENT_INSET, lines, COMMENT_PT.max, COMMENT_PT.min, tm)
  if (!fitted) return { fits: false, sizePt: COMMENT_PT.min, shrunk: true }
  return { fits: true, sizePt: fitted.sizePt, shrunk: fitted.sizePt < COMMENT_PT.max }
}

/** `YYYY-MM-DDTHH:mm:ss` → value for `<input type="datetime-local">`. */
export function toDatetimeLocal(capturedAt: string | null): string {
  return capturedAt ? capturedAt.slice(0, 16) : ''
}

/** `<input type="datetime-local">` value → naive `YYYY-MM-DDTHH:mm:ss`, or null when empty. */
export function fromDatetimeLocal(value: string): string | null {
  if (value === '') return null
  return value.length === 16 ? `${value}:00` : value
}

/** Rough character budget for the title while the font is still loading. */
const FALLBACK_TITLE_CHARS = 40

/** Would this title fit the title box on one line (shrinking down to 12pt)? */
export function checkTitle(title: string, tm: TextMeasurer | null): CommentCheck {
  if (!tm) return { fits: title.length <= FALLBACK_TITLE_CHARS, sizePt: TITLE_PT.max, shrunk: false }
  const box = titleBox(metricsFor('normal'))
  const size = fitSingleLine(title, box.w, TITLE_PT.max, TITLE_PT.min, tm)
  if (size === null) return { fits: false, sizePt: TITLE_PT.min, shrunk: true }
  return { fits: true, sizePt: size, shrunk: size < TITLE_PT.max }
}
