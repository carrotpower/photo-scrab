import { useEffect, useMemo, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon, Trash2Icon } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { checkComment, fromDatetimeLocal, toDatetimeLocal } from '@/lib/editor/commentFit'
import { neighborIds } from '@/lib/editor/navigation'
import type { Page, PlacedPhoto } from '@/lib/layout'
import { formatCaptured } from '@/lib/model/format'
import type { TextMeasurer } from '@/lib/text/measure'
import { useEditorStore } from '@/state/editorStore'
import { NO_DATE } from './PhotoStrip'

interface Props {
  photoId: string | null
  pages: Page[]
  measurer: TextMeasurer | null
  onClose(): void
  /** Switch the dialog to another photo (prev/next). */
  onSelect(id: string): void
}

export const COMMENT_FULL = '칸이 가득 찼어요'
export const COMMENT_SHRUNK = '글자가 작아져요'
const NO_ORDER: string[] = []

function findPlaced(pages: Page[], id: string): PlacedPhoto | undefined {
  for (const page of pages) for (const p of page.photos) if (p.id === id) return p
  return undefined
}

/** Edit one photo's comment and date; the comment is gated by whether it fits its box on the page. */
export function PhotoEditDialog({ photoId, pages, measurer, onClose, onSelect }: Props) {
  const photo = useEditorStore((s) => s.photos.find((p) => p.id === photoId))
  const thumbUrl = useEditorStore((s) => (photoId ? s.thumbUrls[photoId] : undefined))
  const { updateComment, setCapturedAt, removePhoto } = useEditorStore.getState()
  const placed = photoId ? findPlaced(pages, photoId) : undefined
  const [full, setFull] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => setFull(false), [photoId])

  const check = useMemo(
    () => (photo && placed ? checkComment(photo.comment, placed.commentBox, placed.commentLines, measurer) : null),
    [photo, placed, measurer],
  )

  const onCommentChange = (next: string) => {
    if (!photo || !placed) return
    const c = checkComment(next, placed.commentBox, placed.commentLines, measurer)
    if (!c.fits && next.length > photo.comment.length) {
      setFull(true)
      return
    }
    setFull(false)
    updateComment(photo.id, next)
  }

  const open = photoId !== null && photo !== undefined
  const order = useEditorStore((s) => s.album?.photoOrder ?? NO_ORDER)
  const { prev, next, index } = photoId ? neighborIds(order, photoId) : { prev: null, next: null, index: -1 }
  const goNext = () => (next ? onSelect(next) : onClose())

  return (
    <>
      <Dialog open={open && !confirmDelete} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {index >= 0 ? `${index + 1}번 사진` : '사진'}
              {order.length > 0 && <span className="ml-2 text-sm font-normal text-muted-foreground">{order.length}장 중</span>}
            </DialogTitle>
            <DialogDescription>날짜와 코멘트는 종이에 그대로 인쇄돼요. 비우면 손글씨용 밑줄이 나와요. Ctrl+Enter로 다음 사진.</DialogDescription>
          </DialogHeader>

          {photo && (
            <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
              <div className="paper flex aspect-[4/3] items-center justify-center overflow-hidden p-1 sm:aspect-auto sm:h-40">
                {thumbUrl && <img src={thumbUrl} alt="" className="max-h-full max-w-full object-contain" />}
              </div>
              <div className="grid content-start gap-3">
                <label className="grid gap-1.5">
                  <span className="text-sm font-medium">
                    날짜와 시간 <span className="font-normal text-muted-foreground">{photo.capturedAt ? formatCaptured(photo.capturedAt) : NO_DATE}</span>
                  </span>
                  <Input
                    type="datetime-local"
                    value={toDatetimeLocal(photo.capturedAt)}
                    onChange={(e) => setCapturedAt(photo.id, fromDatetimeLocal(e.target.value))}
                    step={60}
                  />
                </label>
                <label className="grid gap-1.5">
                  <span className="flex items-center justify-between text-sm font-medium">
                    코멘트
                    <span className="text-xs font-normal text-muted-foreground" aria-live="polite">
                      {full || (check && !check.fits) ? COMMENT_FULL : check?.shrunk ? COMMENT_SHRUNK : placed ? `${placed.commentLines}줄` : ''}
                    </span>
                  </span>
                  <Textarea
                    value={photo.comment}
                    onChange={(e) => onCommentChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault()
                        goNext()
                      }
                    }}
                    rows={Math.min(placed?.commentLines ?? 2, 6)}
                    placeholder="비워 두면 손으로 쓸 수 있어요"
                    aria-invalid={full || undefined}
                    autoFocus
                  />
                </label>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
              <Trash2Icon data-icon="inline-start" /> 이 사진 삭제
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={!prev} onClick={() => prev && onSelect(prev)} aria-label="이전 사진">
                <ChevronLeftIcon data-icon="inline-start" /> 이전
              </Button>
              <Button variant="outline" size="sm" disabled={!next} onClick={() => next && onSelect(next)} aria-label="다음 사진">
                다음 <ChevronRightIcon data-icon="inline-end" />
              </Button>
              <Button onClick={onClose}>완료</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>이 사진을 앨범에서 뺄까요?</AlertDialogTitle>
            <AlertDialogDescription>코멘트도 함께 지워져요. 원본 사진 파일은 그대로예요.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                if (photo) await removePhoto(photo.id)
                setConfirmDelete(false)
                onClose()
              }}
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
