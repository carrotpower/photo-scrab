import { metricsFor, titleBox, type Binding, type Box, type Page } from '@/lib/layout'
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
const FALLBACK_TITLE_CHARS = 34

/** Would this title fit the title box on one line (shrinking down to 12pt)? The box is 8mm narrower with a binding gutter. */
export function checkTitle(title: string, tm: TextMeasurer | null, binding: Binding = 'none'): CommentCheck {
  if (!tm) return { fits: title.length <= FALLBACK_TITLE_CHARS, sizePt: TITLE_PT.max, shrunk: false }
  const box = titleBox(metricsFor('normal', binding))
  const size = fitSingleLine(title, box.w, TITLE_PT.max, TITLE_PT.min, tm)
  if (size === null) return { fits: false, sizePt: TITLE_PT.min, shrunk: true }
  return { fits: true, sizePt: size, shrunk: size < TITLE_PT.max }
}

export function overflowMessage(n: number): string {
  return `코멘트가 칸에 안 들어가는 사진이 ${n}장 있어요`
}

/**
 * Photos whose typed comment no longer fits the box the layout gave them —
 * this happens after a preset change or a photo added/removed, never while
 * typing (the dialog gates keystrokes). Empty comments never overflow.
 */
export function overflowingIds(pages: Page[], comments: Record<string, string>, tm: TextMeasurer | null): string[] {
  if (!tm) return []
  const out: string[] = []
  for (const page of pages) {
    for (const placed of page.photos) {
      const text = comments[placed.id] ?? ''
      if (text.trim() === '') continue
      if (!checkComment(text, placed.commentBox, placed.commentLines, tm).fits) out.push(placed.id)
    }
  }
  return out
}
