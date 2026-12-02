import { metricsFor, type Binding, type SizePreset } from './metrics'
import { paginate, type Page } from './pages'
import { breakIntoRows, type PhotoAspect } from './rows'

export * from './metrics'
export * from './rows'
export * from './pages'

/** Full pipeline: ordered photo aspects → placed pages for the given size preset and binding. */
export function layoutAlbum(photos: PhotoAspect[], preset: SizePreset, binding: Binding = 'none'): Page[] {
  const m = metricsFor(preset, binding)
  return paginate(breakIntoRows(photos, m), m)
}
