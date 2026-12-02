export interface Neighbors {
  prev: string | null
  next: string | null
  /** Position of `id` in `order`, or -1. */
  index: number
}

/** The photos before and after `id` in the album order, for stepping through the edit dialog. */
export function neighborIds(order: string[], id: string): Neighbors {
  const index = order.indexOf(id)
  if (index < 0) return { prev: null, next: null, index }
  return { prev: index > 0 ? order[index - 1] : null, next: index < order.length - 1 ? order[index + 1] : null, index }
}
