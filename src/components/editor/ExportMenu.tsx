import { useState } from 'react'
import { FileDownIcon, PackageIcon, Share2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Progress, ProgressIndicator, ProgressTrack } from '@/components/ui/progress'
import { canShareFiles, exportFileName, shareOrDownload, type ShareOutcome } from '@/lib/download'
import { loadFontBytes } from '@/lib/font'
import { metricsFor } from '@/lib/layout'
import type { RenderPhoto } from '@/lib/pdf/render'
import { exportAlbumPackage } from '@/lib/storage/albumPackage'
import { selectPages, useEditorStore } from '@/state/editorStore'

export const PDF_SAVED = 'PDF를 저장했어요'
export const PDF_SHARED = 'PDF를 보냈어요'
export const PACKAGE_SAVED = '앨범 파일을 저장했어요'
export const PACKAGE_SHARED = '앨범 파일을 보냈어요'

/** Phones with a share sheet get "공유" wording and the sheet; everything else downloads. */
const PDF_SHARE = canShareFiles('application/pdf')
const ZIP_SHARE = canShareFiles('application/zip')

function report(outcome: ShareOutcome, saved: string, shared: string) {
  if (outcome === 'shared') toast.success(shared)
  else if (outcome === 'downloaded') toast.success(saved)
  // 'cancelled': the viewer closed the sheet, nothing to say
}

/** "PDF 저장" (or "PDF 공유" on phones) button for the top bar. Disabled with no photos. */
export function SavePdfButton() {
  const photoCount = useEditorStore((s) => s.photos.length)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const s = useEditorStore.getState()
    if (!s.album || s.photos.length === 0) return
    setBusy(true)
    try {
      // pdf-lib is only needed here, so it stays out of the initial bundle.
      const [{ renderAlbumPdf }, fontBytes] = await Promise.all([import('@/lib/pdf/render'), loadFontBytes()])
      const photos = new Map<string, RenderPhoto>()
      for (const p of s.photos) {
        photos.set(p.id, {
          jpegBytes: new Uint8Array(await p.printBlob.arrayBuffer()),
          capturedAt: p.capturedAt,
          comment: p.comment,
        })
      }
      const bytes = await renderAlbumPdf({
        title: s.album.title,
        pages: selectPages(s),
        photos,
        fontBytes,
        metrics: metricsFor(s.album.sizePreset),
      })
      const pdf = new Blob([bytes as BlobPart], { type: 'application/pdf' })
      setBusy(false)
      report(await shareOrDownload(pdf, exportFileName(s.album.title, 'pdf'), s.album.title || '앨범'), PDF_SAVED, PDF_SHARED)
    } catch (err) {
      console.error(err)
      toast.error('PDF를 만들지 못했어요. 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button size="sm" onClick={save} disabled={photoCount === 0 || busy}>
        {PDF_SHARE ? <Share2Icon data-icon="inline-start" /> : <FileDownIcon data-icon="inline-start" />} {PDF_SHARE ? 'PDF 공유' : 'PDF 저장'}
      </Button>
      <Dialog open={busy}>
        <DialogContent showCloseButton={false} className="sm:max-w-xs">
          <DialogTitle>PDF 만드는 중</DialogTitle>
          <DialogDescription>사진 {photoCount}장을 종이에 올리고 있어요.</DialogDescription>
          <Progress value={null} aria-label="PDF 생성 중">
            <ProgressTrack>
              <ProgressIndicator />
            </ProgressTrack>
          </Progress>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Menu item: export this album as a .album.zip package (shared on phones, downloaded elsewhere). */
export function ExportPackageItem() {
  const onClick = async () => {
    const s = useEditorStore.getState()
    if (!s.album) return
    try {
      const blob = await exportAlbumPackage(s.album.id)
      report(await shareOrDownload(blob, exportFileName(s.album.title, 'album.zip'), s.album.title || '앨범'), PACKAGE_SAVED, PACKAGE_SHARED)
    } catch (err) {
      console.error(err)
      toast.error('앨범 파일을 만들지 못했어요.')
    }
  }
  return (
    <DropdownMenuItem onClick={onClick}>
      <PackageIcon /> {ZIP_SHARE ? '앨범 파일 보내기' : '앨범 파일로 내보내기'}
    </DropdownMenuItem>
  )
}
