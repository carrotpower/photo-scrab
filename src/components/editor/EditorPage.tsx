import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ImagesIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { checkTitle, overflowMessage, overflowingIds } from '@/lib/editor/commentFit'

export const TITLE_FULL = '제목이 너무 길어요. 한 줄에 들어가는 만큼만 쓸 수 있어요'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from '@/components/ui/drawer'
import { EmptyState } from '@/components/common/EmptyState'
import { SizePresetToggle } from '@/components/common/SizePresetToggle'
import { PagePreviewList } from '@/components/preview/PagePreviewList'
import type { PreviewPhoto } from '@/components/preview/PageSvg'
import { loadMeasurer } from '@/lib/font'
import { metricsFor } from '@/lib/layout'
import type { TextMeasurer } from '@/lib/text/measure'
import { selectPages, useEditorStore } from '@/state/editorStore'
import { BindingDialog, BindingMenuItem } from './BindingDialog'
import { CoverDialog, CoverMenuItem } from './CoverDialog'
import { EditorActions } from './EditorActions'
import { ExportPackageItem, SavePdfButton, ShareReadyDialog } from './ExportMenu'
import { PhotoEditDialog } from './PhotoEditDialog'
import { PhotoStrip } from './PhotoStrip'
import { RemovePhotoDialog } from './RemovePhotoDialog'
import { TopBar } from './TopBar'

export function EditorPage() {
  const { id } = useParams()
  const album = useEditorStore((s) => s.album)
  const photos = useEditorStore((s) => s.photos)
  const thumbUrls = useEditorStore((s) => s.thumbUrls)
  const loading = useEditorStore((s) => s.loading)
  const pages = useEditorStore(selectPages)
  const { load, unload, setTitle, setPreset, reorder } = useEditorStore.getState()
  const [measurer, setMeasurer] = useState<TextMeasurer | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // Photo whose ✕ was tapped in a strip; the confirm dialog takes it from here.
  const [removeId, setRemoveId] = useState<string | null>(null)
  const [bindingOpen, setBindingOpen] = useState(false)
  const [coverOpen, setCoverOpen] = useState(false)

  useEffect(() => {
    if (id) void load(id)
    return () => unload()
  }, [id, load, unload])

  useEffect(() => {
    loadMeasurer().then(setMeasurer).catch(() => setMeasurer(null))
  }, [])

  // Comments that stopped fitting after a relayout: mark them and say so once per new offender.
  const overflowIds = useMemo(() => {
    const comments: Record<string, string> = {}
    for (const p of photos) comments[p.id] = p.comment
    return new Set(overflowingIds(pages, comments, measurer))
  }, [pages, photos, measurer])
  const seenOverflow = useRef<ReadonlySet<string>>(new Set())
  useEffect(() => {
    const fresh = [...overflowIds].filter((id) => !seenOverflow.current.has(id))
    seenOverflow.current = overflowIds
    if (fresh.length > 0) {
      toast.warning(overflowMessage(overflowIds.size), { id: 'comment-overflow', description: '느낌표가 붙은 사진을 열어 코멘트를 줄여 주세요' })
    }
  }, [overflowIds])

  const previewPhotos = useMemo(() => {
    const out: Record<string, PreviewPhoto> = {}
    for (const p of photos) out[p.id] = { thumbUrl: thumbUrls[p.id] ?? '', capturedAt: p.capturedAt, comment: p.comment }
    return out
  }, [photos, thumbUrls])

  if (!loading && !album) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-16">
        <EmptyState
          title="앨범을 찾을 수 없어요"
          description="삭제됐거나 다른 기기에서 만든 앨범일 수 있어요."
          action={
            <Button nativeButton={false} render={<Link to="/" />}>
              앨범 목록으로
            </Button>
          }
        />
      </main>
    )
  }
  if (!album) return null

  const metrics = metricsFor(album.sizePreset, album.binding)

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        title={album.title}
        onTitleChange={(next) => {
          // Same gate as comments: a title that would not fit the title box even at 12pt cannot grow further.
          if (!checkTitle(next, measurer, album.binding).fits && next.length > album.title.length) {
            toast.warning(TITLE_FULL, { id: 'title-full' })
            return
          }
          setTitle(next)
        }}
        preset={album.sizePreset}
        onPresetChange={setPreset}
        actions={
          <>
            <EditorActions
              extraItems={
                <>
                  <BindingMenuItem onOpen={() => setBindingOpen(true)} />
                  <CoverMenuItem onOpen={() => setCoverOpen(true)} />
                  <ExportPackageItem />
                </>
              }
            />
            <SavePdfButton />
            <ShareReadyDialog />
            <BindingDialog open={bindingOpen} onOpenChange={setBindingOpen} />
            <CoverDialog open={coverOpen} onOpenChange={setCoverOpen} measurer={measurer} />
          </>
        }
      />
      <PhotoEditDialog photoId={selectedId} pages={pages} measurer={measurer} onClose={() => setSelectedId(null)} onSelect={setSelectedId} />
      <RemovePhotoDialog photoId={removeId} onOpenChange={(open) => !open && setRemoveId(null)} />
      <div className="mx-auto flex w-full max-w-[1400px] flex-1 gap-6 px-3 py-6 sm:px-5">
        <aside className="hidden w-44 shrink-0 md:block" aria-label="사진 목록">
          <div className="sticky top-16 max-h-[calc(100dvh-5rem)] overflow-y-auto pr-1">
            <PhotoStrip
              photos={photos}
              thumbUrls={thumbUrls}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onReorder={reorder}
              onRemove={setRemoveId}
              overflowIds={overflowIds}
            />
          </div>
        </aside>
        <section className="min-w-0 flex-1 pb-20 md:pb-0" aria-label="페이지 미리보기">
          {photos.length === 0 ? (
            <EmptyState title="사진을 추가해 주세요" description="사진이 들어오면 페이지가 바로 짜여요." />
          ) : (
            <PagePreviewList
              pages={pages}
              title={album.title}
              photos={previewPhotos}
              metrics={metrics}
              measurer={measurer}
              selectedId={selectedId}
              onPhotoClick={setSelectedId}
              overflowIds={overflowIds}
            />
          )}
        </section>
      </div>

      {/* Phone: the prints live in a bottom drawer */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-rule bg-background/95 p-3 backdrop-blur md:hidden">
        <Drawer>
          <DrawerTrigger render={<Button variant="outline" className="w-full" />}>
            <ImagesIcon data-icon="inline-start" /> 사진 {photos.length}장 · 순서 바꾸기
          </DrawerTrigger>
          <DrawerContent className="max-h-[80dvh]">
            <DrawerHeader className="flex-row items-center justify-between">
              <div>
                <DrawerTitle>사진</DrawerTitle>
                <DrawerDescription>사진 아래 손잡이를 끌면 순서가 바뀌어요. 사진을 누르면 코멘트를 써요.</DrawerDescription>
              </div>
              <SizePresetToggle value={album.sizePreset} onChange={setPreset} size="sm" />
            </DrawerHeader>
            <div className="overflow-x-auto px-4 pb-6">
              <PhotoStrip
                photos={photos}
                thumbUrls={thumbUrls}
                selectedId={selectedId}
                orientation="horizontal"
                onSelect={setSelectedId}
                onReorder={reorder}
                onRemove={setRemoveId}
                overflowIds={overflowIds}
              />
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    </div>
  )
}
