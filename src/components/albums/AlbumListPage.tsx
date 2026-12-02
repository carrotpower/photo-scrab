import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FolderInputIcon, PlusIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common/EmptyState'
import { AlbumCard, UNTITLED } from './AlbumCard'
import { NewAlbumDialog } from './NewAlbumDialog'
import type { Album } from '@/lib/model/types'
import { deleteAlbum, listAlbums } from '@/lib/storage/albums'
import { importAlbumPackage } from '@/lib/storage/albumPackage'
import { createUndoableDelete } from '@/lib/storage/undoableDelete'

export const IMPORT_FAILED = '앨범 파일을 읽을 수 없어요'
/** How long the "되돌리기" toast stays before the album is really deleted. */
export const UNDO_DELETE_MS = 5000

export function AlbumListPage() {
  const navigate = useNavigate()
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [newOpen, setNewOpen] = useState(false)

  const refresh = useCallback(() => {
    listAlbums().then(setAlbums)
  }, [])

  useEffect(refresh, [refresh])

  // No confirm dialog: the card disappears at once and a toast offers 되돌리기 for a few seconds.
  const deletes = useMemo(() => createUndoableDelete(deleteAlbum, UNDO_DELETE_MS), [])
  useEffect(() => () => void deletes.flush(), [deletes])
  const removeAlbum = (album: Album) => {
    setAlbums((prev) => (prev ? prev.filter((a) => a.id !== album.id) : prev))
    deletes.schedule(album.id)
    toast(`“${album.title || UNTITLED}” 앨범을 삭제했어요`, {
      id: `delete-${album.id}`,
      duration: UNDO_DELETE_MS,
      action: {
        label: '되돌리기',
        onClick: () => {
          if (deletes.undo(album.id)) refresh()
        },
      },
    })
  }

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

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">포토스크랩</h1>
          <p className="mt-1 text-sm text-muted-foreground">사진 묶음을 넣으면 A4 앨범이 돼요. 인쇄해서 클리어파일에 끼우세요.</p>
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
            <AlbumCard key={a.id} album={a} onDelete={removeAlbum} />
          ))}
        </section>
      )}

      <NewAlbumDialog open={newOpen} onOpenChange={setNewOpen} onCreated={(id) => navigate(`/album/${id}`)} />
    </main>
  )
}
