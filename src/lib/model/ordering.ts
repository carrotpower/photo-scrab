import type { Album, PhotoTime } from './types'

/**
 * Chronological order: dated photos ascending by capture time (ISO strings
 * compare lexically), then undated photos in selection order.
 */
export function sortByTime(photos: PhotoTime[]): string[] {
  const dated = photos.filter((p) => p.capturedAt !== null)
  const undated = photos.filter((p) => p.capturedAt === null)
  const bySelection = (a: PhotoTime, b: PhotoTime) => a.selectionIndex - b.selectionIndex
  dated.sort((a, b) => (a.capturedAt! < b.capturedAt! ? -1 : a.capturedAt! > b.capturedAt! ? 1 : bySelection(a, b)))
  undated.sort(bySelection)
  return [...dated, ...undated].map((p) => p.id)
}

/**
 * Order after new photos join an album: a never-reordered album is re-sorted
 * as a whole; a manually ordered one keeps its order and appends the new
 * photos in chronological order.
 */
export function orderAfterAdding(
  album: Pick<Album, 'photoOrder' | 'manuallyOrdered'>,
  existing: PhotoTime[],
  added: PhotoTime[],
): string[] {
  if (!album.manuallyOrdered) return sortByTime([...existing, ...added])
  return [...album.photoOrder, ...sortByTime(added)]
}
