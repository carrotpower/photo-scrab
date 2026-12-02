import { toast } from 'sonner'
import { registerSW } from 'virtual:pwa-register'
import { isHomeRoute, updateOutcome, type UpdateOutcome } from './pwaUpdate'

export const UPDATE_READY = '새 버전이 준비됐어요'
export const UP_TO_DATE = '최신 버전이에요'
export const UPDATING = '새 버전을 받고 있어요. 잠시 뒤 다시 열려요.'
const CHECK_EVERY_MS = 15 * 60 * 1000

let registration: ServiceWorkerRegistration | undefined

/**
 * Register the service worker and keep the app current:
 * - check for a newer build whenever the app comes back to the screen (a PWA that was
 *   only backgrounded never navigates, so the browser would not check on its own),
 *   plus every 15 minutes while open;
 * - when a newer build has activated, reload at once on the album list, or offer a
 *   reload elsewhere so typed work is not lost.
 */
export function setupPwa(): void {
  registerSW({
    immediate: true,
    onNeedReload() {
      if (isHomeRoute(window.location.hash)) {
        window.location.reload()
        return
      }
      toast(UPDATE_READY, {
        id: 'pwa-update',
        duration: Infinity,
        action: { label: '새로고침', onClick: () => window.location.reload() },
      })
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return
      registration = reg
      setInterval(() => void reg.update(), CHECK_EVERY_MS)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void reg.update()
      })
    },
  })
}

/** Explicit check from the version footer. Resolves once the browser has compared sw.js. */
export async function checkForUpdate(): Promise<UpdateOutcome | 'unsupported'> {
  if (!registration) return 'unsupported'
  await registration.update()
  return updateOutcome(registration)
}
