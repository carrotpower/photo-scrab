const DAY = /^(\d{4})-(\d{2})-(\d{2})T/

/**
 * The album's date span for the cover, from the photos' capture dates:
 * one day → `2026.11.14`; a span in one year → `2026.11.14 – 11.20`;
 * across years → `2026.12.30 – 2027.01.02`; no dated photo → ''.
 */
export function autoPeriod(photos: { capturedAt: string | null }[]): string {
  const days = photos
    .map((p) => (p.capturedAt ? DAY.exec(p.capturedAt) : null))
    .filter((m): m is RegExpExecArray => m !== null)
    .map(([, y, mo, d]) => ({ key: `${y}${mo}${d}`, y, mo, d }))
    .sort((a, b) => a.key.localeCompare(b.key))
  if (days.length === 0) return ''
  const first = days[0]
  const last = days[days.length - 1]
  const full = (x: typeof first) => `${x.y}.${x.mo}.${x.d}`
  if (first.key === last.key) return full(first)
  if (first.y === last.y) return `${full(first)} – ${last.mo}.${last.d}`
  return `${full(first)} – ${full(last)}`
}
