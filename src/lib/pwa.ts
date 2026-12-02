import { toast } from 'sonner'
import { registerSW } from 'virtual:pwa-register'

export const UPDATE_READY = '새 버전이 준비됐어요'
const CHECK_EVERY_MS = 60 * 60 * 1000

/**
 * Register the service worker. When a newer build has been installed while this
 * page was open, offer a reload instead of reloading under the viewer's hands.
 */
export function setupPwa(): void {
  registerSW({
    immediate: true,
    onNeedReload() {
      toast(UPDATE_READY, {
        id: 'pwa-update',
        duration: Infinity,
        action: { label: '새로고침', onClick: () => window.location.reload() },
      })
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return
      setInterval(() => void registration.update(), CHECK_EVERY_MS)
    },
  })
}
