const NAIVE_TS = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/

/** `2026-11-14T10:32:05` → `2026.11.14 10:32`; null or malformed → ''. Pure string work, no timezone. */
export function formatCaptured(capturedAt: string | null): string {
  if (capturedAt === null) return ''
  const m = NAIVE_TS.exec(capturedAt)
  if (!m) return ''
  const [, y, mo, d, h, mi] = m
  return `${y}.${mo}.${d} ${h}:${mi}`
}
