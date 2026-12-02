import type { Binding, SizePreset } from '@/lib/layout/metrics'

export type { Binding, SizePreset }

/** What goes on the separate cover PDF. `period: null` means "work it out from the photo dates". */
export interface CoverSettings {
  photoId: string | null
  period: string | null
  line: string
}

export const DEFAULT_COVER: CoverSettings = { photoId: null, period: null, line: '' }

export interface Album {
  id: string
  title: string
  sizePreset: SizePreset
  /** How the pages will be kept: clear file (no gutter), or bound after single-/double-sided printing. */
  binding: Binding
  cover: CoverSettings
  /** Photo ids in display order. */
  photoOrder: string[]
  /** True once the user has dragged photos; later additions then append instead of re-sorting. */
  manuallyOrdered: boolean
  createdAt: string
  updatedAt: string
}

export interface PhotoRecord {
  id: string
  albumId: string
  /** JPEG, long side ≤ 2000px. */
  printBlob: Blob
  /** JPEG, long side ≤ 400px. */
  thumbBlob: Blob
  width: number
  height: number
  /** Naive local timestamp `YYYY-MM-DDTHH:mm:ss`, or null when unknown. */
  capturedAt: string | null
  comment: string
  originalName: string
  /** Position in the user's original selection; tie-breaker for sorting. */
  selectionIndex: number
}

export interface ImportedPhoto {
  printBlob: Blob
  thumbBlob: Blob
  width: number
  height: number
  capturedAt: string | null
  originalName: string
}

export type PhotoTime = Pick<PhotoRecord, 'id' | 'capturedAt' | 'selectionIndex'>
