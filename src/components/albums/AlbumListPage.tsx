import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CircleHelpIcon, FolderInputIcon, PlusIcon } from 'lucide-react'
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
import { EmptyState } from '@/components/common/EmptyState'
import { formatBuildTime } from '@/lib/version'
import { UPDATING, UP_TO_DATE, checkForUpdate } from '@/lib/pwa'
import { AlbumCard, UNTITLED } from './AlbumCard'
import { NewAlbumDialog } from './NewAlbumDialog'
import type { Album } from '@/lib/model/types'
import { deleteAlbum, listAlbums } from '@/lib/storage/albums'
import { importAlbumPackage } from '@/lib/storage/albumPackage'

export const IMPORT_FAILED = '앨범 파일을 읽을 수 없어요'

export function AlbumListPage() {
  const navigate = useNavigate()
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<Album | null>(null)

  const refresh = useCallback(() => {
    listAlbums().then(setAlbums)
  }, [])

  useEffect(refresh, [refresh])

  const importInput = useRef<HTMLInputElement>(null)
  const importPackage = async (file: File | undefined) => {
    if (!file) return
    try {
      const album = await importAlbumPackage(file)
      toast.success(`“${album.title || UNTITLED}” 앨범을 가져왔어요`)
      refresh()
    } catch (err) {
      console.warn('album package rejected', err)
      toast.error(IMPORT_FAILED)
    } finally {
      if (importInput.current) importInput.current.value = ''
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    await deleteAlbum(pendingDelete.id)
    setPendingDelete(null)
    toast.success('앨범을 삭제했어요')
    refresh()
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">포토스크랩</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            사진 묶음을 넣으면 A4 앨범이 돼요. 인쇄해서 클리어파일에 끼우거나 제본하세요.{' '}
            <Link to="/help" className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground">
              <CircleHelpIcon className="size-3.5" /> 사용법
            </Link>
          </p>
        </div>
        <div className="flex gap-2">
          <input
            ref={importInput}
            type="file"
            accept=".zip,application/zip"
            className="sr-only"
            aria-hidden
            tabIndex={-1}
            onChange={(e) => void importPackage(e.target.files?.[0])}
          />
          <Button variant="outline" onClick={() => importInput.current?.click()}>
            <FolderInputIcon data-icon="inline-start" /> 앨범 가져오기
          </Button>
          <Button onClick={() => setNewOpen(true)}>
            <PlusIcon data-icon="inline-start" /> 새 앨범
          </Button>
        </div>
      </header>

      {albums === null ? null : albums.length === 0 ? (
        <EmptyState
          title="첫 앨범을 만들어 보세요"
          description="여행이나 만들기 활동 사진을 골라 넣으면 페이지가 저절로 짜여요."
          action={
            <Button onClick={() => setNewOpen(true)}>
              <PlusIcon data-icon="inline-start" /> 새 앨범
            </Button>
          }
        />
      ) : (
        <section className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {albums.map((a) => (
            <AlbumCard key={a.id} album={a} onDelete={setPendingDelete} />
          ))}
        </section>
      )}

      <NewAlbumDialog open={newOpen} onOpenChange={setNewOpen} onCreated={(id) => navigate(`/album/${id}`)} />

      <AlertDialog open={pendingDelete !== null} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>앨범을 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              “{pendingDelete?.title || UNTITLED}”의 사진과 코멘트가 이 기기에서 지워져요. 되돌릴 수 없어요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <p className="mt-16 text-center text-xs text-muted-foreground">
        <Link to="/help" className="underline underline-offset-2 hover:text-foreground">
          사용법
        </Link>
        <span className="mx-2">·</span>
        버전 {formatBuildTime(__BUILD_TIME__)}
        <button
          type="button"
          className="ml-2 underline underline-offset-2 hover:text-foreground"
          onClick={async () => {
            const outcome = await checkForUpdate()
            if (outcome === 'updating') toast.info(UPDATING)
            else toast.success(UP_TO_DATE)
          }}
        >
          업데이트 확인
        </button>
      </p>
    </main>
  )
}
