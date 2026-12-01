import { useRef, useState } from 'react'
import { ImagePlusIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ImportProgressDialog } from '@/components/common/ImportProgressDialog'
import { SizePresetToggle } from '@/components/common/SizePresetToggle'
import { importFiles, type ImportProgress } from '@/lib/image/import'
import type { SizePreset } from '@/lib/model/types'
import { addPhotos, createAlbum, deleteAlbum } from '@/lib/storage/albums'

interface Props {
  open: boolean
  onOpenChange(open: boolean): void
  onCreated(albumId: string): void
}

export const PHOTO_ACCEPT = 'image/*,.heic,.heif'

export function skippedMessage(n: number): string {
  return `${n}개 파일은 사진이 아니어서 건너뛰었어요`
}

export function NewAlbumDialog({ open, onOpenChange, onCreated }: Props) {
  const [title, setTitle] = useState('')
  const [preset, setPreset] = useState<SizePreset>('normal')
  const [files, setFiles] = useState<File[]>([])
  const [progress, setProgress] = useState<ImportProgress | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const reset = () => {
    setTitle('')
    setPreset('normal')
    setFiles([])
  }

  const create = async () => {
    const album = await createAlbum(title.trim(), preset)
    try {
      setProgress({ done: 0, total: files.length, currentName: '' })
      const result = await importFiles(files, setProgress)
      await addPhotos(album.id, result.photos)
      if (result.skipped.length > 0) toast.warning(skippedMessage(result.skipped.length))
      onOpenChange(false)
      reset()
      onCreated(album.id)
    } catch (err) {
      await deleteAlbum(album.id)
      toast.error('사진을 가져오지 못했어요. 다시 시도해 주세요.')
      console.error(err)
    } finally {
      setProgress(null)
    }
  }

  return (
    <>
      <Dialog
        open={open && progress === null}
        onOpenChange={(next) => {
          onOpenChange(next)
          if (!next) reset()
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>새 앨범</DialogTitle>
            <DialogDescription>인쇄할 사진만 골라서 넣어 주세요. 한 앨범이 한 묶음이에요.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <label className="grid gap-1.5">
              <span className="text-sm font-medium">제목</span>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="비워 두면 손으로 쓸 수 있어요"
                maxLength={40}
                autoFocus
              />
            </label>

            <div className="grid gap-1.5">
              <span className="text-sm font-medium">사진 크기</span>
              <SizePresetToggle value={preset} onChange={setPreset} />
            </div>

            <div className="grid gap-1.5">
              <span className="text-sm font-medium">사진</span>
              <input
                ref={fileInput}
                type="file"
                multiple
                accept={PHOTO_ACCEPT}
                className="sr-only"
                onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
              />
              <Button type="button" variant="outline" className="justify-start" onClick={() => fileInput.current?.click()}>
                <ImagePlusIcon data-icon="inline-start" />
                {files.length === 0 ? '사진 고르기' : `${files.length}장 선택됨 · 다시 고르기`}
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              취소
            </Button>
            <Button onClick={create} disabled={files.length === 0}>
              앨범 만들기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ImportProgressDialog progress={progress} />
    </>
  )
}
