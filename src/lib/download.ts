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
