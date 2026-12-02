import { useState } from 'react'
import { BookImageIcon, FileDownIcon, Share2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { CoverSvg } from '@/components/preview/CoverSvg'
import { autoPeriod } from '@/lib/cover/period'
import { exportFileName } from '@/lib/download'
import { loadFontBytes } from '@/lib/font'
import { metricsFor } from '@/lib/layout'
import type { TextMeasurer } from '@/lib/text/measure'
import { useEditorStore } from '@/state/editorStore'
import { deliver, useShare } from './ExportMenu'

export const COVER_PDF_FAILED = '표지 PDF를 만들지 못했어요. 다시 시도해 주세요.'
export const NO_COVER_PHOTO = '사진 없이'

/** 표지: pick a photo, fix the period and a free line, see it, and save the cover as its own PDF. */
export function CoverDialog({ open, onOpenChange, measurer }: { open: boolean; onOpenChange(open: boolean): void; measurer: TextMeasurer | null }) {
  const album = useEditorStore((s) => s.album)
  const photos = useEditorStore((s) => s.photos)
  const thumbUrls = useEditorStore((s) => s.thumbUrls)
  const { setCover } = useEditorStore.getState()
  const [busy, setBusy] = useState(false)
  const pdfShare = useShare('application/pdf')
  if (!album) return null

  const cover = album.cover
  const auto = autoPeriod(photos)
  const period = cover.period ?? auto
  const chosen = cover.photoId ? photos.find((p) => p.id === cover.photoId) : undefined
  const metrics = metricsFor(album.sizePreset, album.binding)

  const save = async () => {
    setBusy(true)
    try {
      const [{ renderCoverPdf }, fontBytes] = await Promise.all([import('@/lib/pdf/cover'), loadFontBytes()])
      const bytes = await renderCoverPdf({
        title: album.title,
        period,
        line: cover.line,
        photo: chosen ? { jpegBytes: new Uint8Array(await chosen.printBlob.arrayBuffer()), width: chosen.width, height: chosen.height } : null,
        fontBytes,
        metrics,
      })
      deliver(
        {
          blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
          filename: exportFileName(`${album.title || '앨범'} 표지`, 'pdf'),
          title: `${album.title || '앨범'} 표지`,
          kind: 'pdf',
        },
        pdfShare,
      )
      onOpenChange(false)
    } catch (err) {
      console.error(err)
      toast.error(COVER_PDF_FAILED)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>표지</DialogTitle>
          <DialogDescription>표지는 본문과 따로 PDF로 저장돼요. 인쇄소에 표지 파일과 본문 파일을 함께 주세요. 앞면 뒤에 빈 뒷면이 한 장 붙어요.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
          <div className="grid content-start gap-4">
            <div className="grid gap-1.5">
              <span className="text-sm font-medium">대표 사진</span>
              <div role="radiogroup" aria-label="대표 사진" className="flex flex-wrap gap-2">
                <button
                  type="button"
                  role="radio"
                  aria-checked={!chosen}
                  onClick={() => setCover({ photoId: null })}
                  className={
                    'flex h-16 w-16 items-center justify-center rounded-md border text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ' +
                    (!chosen ? 'border-primary bg-accent text-accent-foreground' : 'border-rule text-muted-foreground hover:bg-muted')
                  }
                >
                  {NO_COVER_PHOTO}
                </button>
                {photos.map((p, i) => {
                  const checked = chosen?.id === p.id
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      aria-label={`${i + 1}번 사진을 표지로`}
                      onClick={() => setCover({ photoId: p.id })}
                      className={
                        'h-16 w-16 overflow-hidden rounded-md border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ' +
                        (checked ? 'border-primary ring-2 ring-primary' : 'border-rule')
                      }
                    >
                      {thumbUrls[p.id] && <img src={thumbUrls[p.id]} alt="" className="h-full w-full object-cover" draggable={false} />}
                    </button>
                  )
                })}
              </div>
            </div>

            <label className="grid gap-1.5">
              <span className="text-sm font-medium">
                기간 <span className="font-normal text-muted-foreground">비우면 사진 날짜로 채워요</span>
              </span>
              <Input value={cover.period ?? ''} placeholder={auto || '예: 2026년 11월'} maxLength={40} onChange={(e) => setCover({ period: e.target.value === '' ? null : e.target.value })} />
            </label>

            <label className="grid gap-1.5">
              <span className="text-sm font-medium">
                한 줄 <span className="font-normal text-muted-foreground">이름 등, 비워도 돼요</span>
              </span>
              <Input value={cover.line} placeholder="예: 서연이" maxLength={40} onChange={(e) => setCover({ line: e.target.value })} />
            </label>
          </div>

          <div className="mx-auto w-full max-w-[220px]">
            <CoverSvg
              title={album.title}
              period={period}
              line={cover.line}
              photo={chosen && thumbUrls[chosen.id] ? { thumbUrl: thumbUrls[chosen.id], aspect: chosen.width / chosen.height } : null}
              metrics={metrics}
              measurer={measurer}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            닫기
          </Button>
          <Button onClick={save} disabled={busy}>
            {pdfShare ? <Share2Icon data-icon="inline-start" /> : <FileDownIcon data-icon="inline-start" />} {pdfShare ? '표지 PDF 공유' : '표지 PDF 저장'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** The overflow-menu entry (the dialog is mounted outside the menu so it survives the menu closing). */
export function CoverMenuItem({ onOpen }: { onOpen(): void }) {
  return (
    <DropdownMenuItem onClick={onOpen}>
      <BookImageIcon /> 표지…
    </DropdownMenuItem>
  )
}
