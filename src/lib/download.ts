const INVALID = /[\\/:*?"<>|]/g
const MAX_TITLE_CHARS = 80

/** `<title>.<ext>` with a safe fallback and no characters a file system rejects. */
export function exportFileName(title: string, ext: string): string {
  const cleaned = title.trim().replace(INVALID, '-').slice(0, MAX_TITLE_CHARS)
  return `${cleaned || '앨범'}.${ext}`
}

/** Hand the viewer a file to save (iOS Safari opens its share sheet instead). */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** The slice of `navigator` the share path needs; injectable for tests. */
export interface ShareNavigator {
  canShare?: (data?: ShareData) => boolean
  share?: (data?: ShareData) => Promise<void>
}

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled'

/** True when this browser can hand a file of this type to its share sheet (phones, mostly). */
export function canShareFiles(mimeType: string, nav: ShareNavigator = navigator): boolean {
  if (typeof nav.canShare !== 'function' || typeof nav.share !== 'function') return false
  const probe = new File([new Blob([], { type: mimeType })], 'probe', { type: mimeType })
  return nav.canShare({ files: [probe] })
}

/**
 * Hand the file to the share sheet when the browser offers one (카톡, 프린터 앱, 파일에 저장),
 * otherwise download it. A sheet the viewer dismissed is 'cancelled'; any other share
 * failure (for example the gesture expired while the PDF rendered) falls back to a download.
 */
export async function shareOrDownload(
  blob: Blob,
  filename: string,
  title: string,
  deps: { nav?: ShareNavigator; download?: (blob: Blob, filename: string) => void } = {},
): Promise<ShareOutcome> {
  const nav = deps.nav ?? navigator
  const download = deps.download ?? downloadBlob
  const file = new File([blob], filename, { type: blob.type })
  if (typeof nav.canShare === 'function' && typeof nav.share === 'function' && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title })
      return 'shared'
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
    }
  }
  download(blob, filename)
  return 'downloaded'
}
