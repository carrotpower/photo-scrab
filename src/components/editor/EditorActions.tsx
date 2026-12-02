import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CircleHelpIcon, ClockArrowDownIcon, ImagePlusIcon, MoreVerticalIcon } from 'lucide-react'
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
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ImportProgressDialog } from '@/components/common/ImportProgressDialog'
import { PHOTO_ACCEPT, skippedMessage } from '@/components/albums/NewAlbumDialog'
import type { ImportProgress } from '@/lib/image/import'
import { useEditorStore } from '@/state/editorStore'

interface Props {
  /** Extra menu items appended by later features (export etc.). */
  extraItems?: ReactNode
}

export const RESORT_WARNING = '직접 바꾼 순서가 사라져요'

/** The editor's overflow menu: add photos, re-sort by time, plus whatever later tasks append. */
export function EditorActions({ extraItems }: Props) {
  const manuallyOrdered = useEditorStore((s) => s.album?.manuallyOrdered ?? false)
  const { addFiles, resortByTime } = useEditorStore.getState()
  const fileInput = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<ImportProgress | null>(null)
  const [confirmResort, setConfirmResort] = useState(false)

  const onFiles = async (files: File[]) => {
    if (files.length === 0) return
    setProgress({ done: 0, total: files.length, currentName: '' })
    try {
      const result = await addFiles(files, setProgress)
      if (result.skipped.length > 0) toast.warning(skippedMessage(result.skipped.length))
      if (result.photos.length > 0) toast.success(`사진 ${result.photos.length}장을 추가했어요`)
    } finally {
      setProgress(null)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const doResort = async () => {
    await resortByTime()
    setConfirmResort(false)
    toast.success('시간순으로 정렬했어요')
  }

  return (
    <>
      <input
        ref={fileInput}
        type="file"
        multiple
        accept={PHOTO_ACCEPT}
        className="sr-only"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => void onFiles(Array.from(e.target.files ?? []))}
      />
      <Button variant="outline" size="sm" className="hidden sm:inline-flex" onClick={() => fileInput.current?.click()}>
        <ImagePlusIcon data-icon="inline-start" /> 사진 추가
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="더 보기" />}>
          <MoreVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="sm:hidden" onClick={() => fileInput.current?.click()}>
            <ImagePlusIcon /> 사진 추가
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => (manuallyOrdered ? setConfirmResort(true) : void doResort())}>
            <ClockArrowDownIcon /> 시간순으로 정렬
          </DropdownMenuItem>
          {extraItems && <DropdownMenuSeparator />}
          {extraItems}
          <DropdownMenuSeparator />
          <DropdownMenuItem nativeButton={false} render={<Link to="/help" />}>
            <CircleHelpIcon /> 사용법
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ImportProgressDialog progress={progress} />

      <AlertDialog open={confirmResort} onOpenChange={setConfirmResort}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>시간순으로 다시 정렬할까요?</AlertDialogTitle>
            <AlertDialogDescription>{RESORT_WARNING}. 날짜 없는 사진은 맨 뒤로 가요.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction onClick={doResort}>정렬</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
