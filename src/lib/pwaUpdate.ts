/** Pure helpers for the update flow in pwa.ts (kept apart so they can be unit-tested without the PWA virtual module). */

/** The album list is the only screen where a surprise reload cannot lose typed work. */
export function isHomeRoute(hash: string): boolean {
  return hash === '' || hash === '#' || hash === '#/'
}

export type UpdateOutcome = 'updating' | 'none'

/** After `registration.update()` resolves: did a newer worker show up? */
export function updateOutcome(reg: { installing: unknown; waiting: unknown }): UpdateOutcome {
  return reg.installing || reg.waiting ? 'updating' : 'none'
}
