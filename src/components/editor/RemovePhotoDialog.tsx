import { toast } from 'sonner'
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
import { useEditorStore } from '@/state/editorStore'

interface Props {
  /** The photo to remove, or null when the dialog is closed. */
  photoId: string | null
  onOpenChange(open: boolean): void
  /** Called after the photo is gone (the edit dialog closes itself). */
  onRemoved?(): void
}

export const PHOTO_REMOVED = '사진을 앨범에서 뺐어요'
const NO_ORDER: string[] = []

/** "N번 사진을 앨범에서 뺄까요?" — the one confirm shared by the strip ✕ and the edit dialog. */
export function RemovePhotoDialog({ photoId, onOpenChange, onRemoved }: Props) {
  const order = useEditorStore((s) => s.album?.photoOrder ?? NO_ORDER)
  const index = photoId ? order.indexOf(photoId) : -1

  const remove = async () => {
    if (!photoId) return
    await useEditorStore.getState().removePhoto(photoId)
    onOpenChange(false)
    toast.success(PHOTO_REMOVED)
    onRemoved?.()
  }

  return (
    <AlertDialog open={photoId !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{index >= 0 ? `${index + 1}번 사진을 앨범에서 뺄까요?` : '이 사진을 앨범에서 뺄까요?'}</AlertDialogTitle>
          <AlertDialogDescription>코멘트도 함께 지워져요. 폰에 있는 원본 사진은 그대로예요.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>취소</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={remove}>
            빼기
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
