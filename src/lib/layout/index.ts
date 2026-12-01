import { metricsFor, type SizePreset } from './metrics'
import { paginate, type Page } from './pages'
import { breakIntoRows, type PhotoAspect } from './rows'

export * from './metrics'
export * from './rows'
export * from './pages'

/** Full pipeline: ordered photo aspects → placed pages for the given size preset. */
export function layoutAlbum(photos: PhotoAspect[], preset: SizePreset): Page[] {
  const m = metricsFor(preset)
  return paginate(breakIntoRows(photos, m), m)
}
