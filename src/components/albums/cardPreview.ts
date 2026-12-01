import { layoutAlbum, type Page, type SizePreset } from '@/lib/layout'
import type { PhotoRecord } from '@/lib/model/types'

export interface CardPreview {
  page: Page
  pageCount: number
}

/** The album's first page laid out with its own size preset, for the card on the list screen. */
export function firstPagePreview(photos: PhotoRecord[], order: string[], preset: SizePreset): CardPreview | null {
  const byId = new Map(photos.map((p) => [p.id, p]))
  const ordered = order.map((id) => byId.get(id)).filter((p): p is PhotoRecord => p !== undefined)
  for (const p of photos) if (!order.includes(p.id)) ordered.push(p)
  if (ordered.length === 0) return null
  const pages = layoutAlbum(
    ordered.map((p) => ({ id: p.id, aspect: p.width / p.height })),
    preset,
  )
  return { page: pages[0], pageCount: pages.length }
}
