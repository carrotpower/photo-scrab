import { useState } from 'react'
import { CopyIcon, FileDownIcon, PackageIcon, Share2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { create } from 'zustand'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Progress, ProgressIndicator, ProgressTrack } from '@/components/ui/progress'
import { canShareFiles, downloadBlob, exportFileName, rememberShareUnsupported, shareAvailable, shareOrDownload } from '@/lib/download'
import { loadFontBytes } from '@/lib/font'
import { metricsFor } from '@/lib/layout'
import type { RenderPhoto } from '@/lib/pdf/render'
import { exportAlbumPackage } from '@/lib/storage/albumPackage'
import { selectPages, useEditorStore } from '@/state/editorStore'
import { DUPLEX_HINT } from './BindingDialog'

export const PDF_SAVED = 'PDF를 저장했어요'
export const PDF_SHARED = 'PDF를 보냈어요'
export const PACKAGE_SAVED = '앨범 파일을 저장했어요'
export const PACKAGE_SHARED = '앨범 파일을 보냈어요'

/** A finished file waiting for the viewer to tap 공유 or 저장. */
interface ReadyFile {
  blob: Blob
  filename: string
  title: string
  kind: 'pdf' | 'package'
}

/**
 * Browsers open the share sheet only inside a fresh tap, and making the file takes
 * seconds, so the file is prepared first and the sheet opens from a second tap in
 * this dialog. Kept in a store because the menu item that starts an export unmounts
 * when the menu closes.
 */
const useReadyFile = create<{
  ready: ReadyFile | null
  setReady: (r: ReadyFile | null) => void
  /** Flipped once this browser refuses the sheet, so the buttons turn into plain 저장 right away. */
  unsupported: boolean
  markUnsupported: () => void
}>((set) => ({
  ready: null,
  setReady: (ready) => set({ ready }),
  unsupported: false,
  markUnsupported: () => set({ unsupported: true }),
}))

/** Phones with a working share sheet get "공유" wording and the sheet; everything else downloads. */
export function useShare(mimeType: string): boolean {
  const unsupported = useReadyFile((s) => s.unsupported)
  return !unsupported && shareAvailable(mimeType)
}

/** Where a downloaded file ends up on a phone whose browser cannot share it. */
const DOWNLOAD_HINT = '브라우저의 다운로드 목록에서 열거나 보낼 수 있어요'

function savedMessage(kind: ReadyFile['kind']) {
  return kind === 'pdf' ? PDF_SAVED : PACKAGE_SAVED
}
function sharedMessage(kind: ReadyFile['kind']) {
  return kind === 'pdf' ? PDF_SHARED : PACKAGE_SHARED
}

/** Hand a finished file over: straight to a download, or parked in the dialog on share-capable browsers. */
export function deliver(file: ReadyFile, share: boolean) {
  if (share) {
    useReadyFile.getState().setReady(file)
  } else {
    downloadBlob(file.blob, file.filename)
    // A phone that could share but refuses gets told where the file went.
    toast.success(savedMessage(file.kind), canShareFiles(file.blob.type) ? { description: DOWNLOAD_HINT } : undefined)
  }
}

/** The "준비됐어요" dialog with 공유 / 저장. Mount once near the export buttons. */
export function ShareReadyDialog() {
  const ready = useReadyFile((s) => s.ready)
  const duplex = useEditorStore((s) => s.album?.binding === 'double')
  const setReady = useReadyFile((s) => s.setReady)
  const [sharing, setSharing] = useState(false)
  // Why the browser refused the share sheet, shown in its own dialog so it can be copied and reported.
  const [failure, setFailure] = useState<string | null>(null)

  const share = async () => {
    if (!ready) return
    setSharing(true)
    try {
      // Called directly from the tap so the browser still counts it as a user gesture.
      let reason = ''
      const outcome = await shareOrDownload(ready.blob, ready.filename, ready.title, {
        onShareError: (err) => {
          console.error(err)
          reason = err instanceof Error ? `${err.name}: ${err.message}` : String(err)
        },
      })
      if (outcome === 'cancelled') return // the sheet was closed: keep the dialog so they can retry or save
      if (outcome === 'fallback') {
        rememberShareUnsupported()
        useReadyFile.getState().markUnsupported()
        setFailure(`${reason}\n\n${navigator.userAgent}`)
      } else {
        toast.success(outcome === 'shared' ? sharedMessage(ready.kind) : savedMessage(ready.kind))
      }
      setReady(null)
    } finally {
      setSharing(false)
    }
  }
  const save = () => {
    if (!ready) return
    downloadBlob(ready.blob, ready.filename)
    toast.success(savedMessage(ready.kind))
    setReady(null)
  }
  const copyFailure = async () => {
    if (!failure) return
    try {
      await navigator.clipboard.writeText(failure)
      toast.success('복사했어요')
    } catch {
      toast.error('복사하지 못했어요. 문구를 길게 눌러 복사해 주세요.')
    }
  }

  return (
    <>
      <Dialog open={ready !== null} onOpenChange={(open) => !open && setReady(null)}>
        {ready && (
          <DialogContent className="sm:max-w-xs">
            <DialogHeader>
              <DialogTitle>{ready.kind === 'pdf' ? 'PDF가 준비됐어요' : '앨범 파일이 준비됐어요'}</DialogTitle>
              <DialogDescription>
                {ready.kind === 'pdf'
                  ? '공유를 누르면 카톡, 프린터 앱, 파일에 저장 중에 고를 수 있어요.'
                  : '공유를 누르면 카톡 등으로 가족에게 보낼 수 있어요. 받는 쪽에서 앨범 가져오기로 열어요.'}
                {ready.kind === 'pdf' && duplex && ` ${DUPLEX_HINT}`}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={save} disabled={sharing}>
                <FileDownIcon data-icon="inline-start" /> 저장
              </Button>
              <Button onClick={share} disabled={sharing}>
                <Share2Icon data-icon="inline-start" /> 공유
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      <Dialog open={failure !== null} onOpenChange={(open) => !open && setFailure(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>공유 창을 열지 못해 파일로 저장했어요</DialogTitle>
            <DialogDescription>
              이 브라우저는 파일 공유를 지원하지 않는 것 같아요. 다음부터는 바로 저장하고, 파일은 브라우저의 다운로드 목록에서 열 수 있어요. 아래 문구를 복사해서
              보내 주시면 원인을 더 살펴볼 수 있어요.
            </DialogDescription>
          </DialogHeader>
          <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap break-all select-text">{failure}</pre>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFailure(null)}>
              닫기
            </Button>
            <Button onClick={copyFailure}>
              <CopyIcon data-icon="inline-start" /> 복사
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** "PDF 저장" (or "PDF 공유" on phones) button for the top bar. Disabled with no photos. */
export function SavePdfButton() {
  const photoCount = useEditorStore((s) => s.photos.length)
  const [busy, setBusy] = useState(false)
  const pdfShare = useShare('application/pdf')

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
        metrics: metricsFor(s.album.sizePreset, s.album.binding),
      })
      deliver(
        {
          blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
          filename: exportFileName(s.album.title, 'pdf'),
          title: s.album.title || '앨범',
          kind: 'pdf',
        },
        pdfShare,
      )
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
        {pdfShare ? <Share2Icon data-icon="inline-start" /> : <FileDownIcon data-icon="inline-start" />} {pdfShare ? 'PDF 공유' : 'PDF 저장'}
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
  const zipShare = useShare('application/zip')
  const onClick = async () => {
    const s = useEditorStore.getState()
    if (!s.album) return
    try {
      const blob = await exportAlbumPackage(s.album.id)
      deliver(
        { blob, filename: exportFileName(s.album.title, 'album.zip'), title: s.album.title || '앨범', kind: 'package' },
        zipShare,
      )
    } catch (err) {
      console.error(err)
      toast.error('앨범 파일을 만들지 못했어요.')
    }
  }
  return (
    <DropdownMenuItem onClick={onClick}>
      <PackageIcon /> {zipShare ? '앨범 파일 보내기' : '앨범 파일로 내보내기'}
    </DropdownMenuItem>
  )
}
