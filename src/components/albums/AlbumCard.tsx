import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MoreHorizontalIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { PRESET_LABELS } from '@/components/common/SizePresetToggle'
import { BINDING_LABELS } from '@/components/editor/BindingDialog'
import { PageSvg, type PreviewPhoto } from '@/components/preview/PageSvg'
import { metricsFor } from '@/lib/layout'
import type { Album, PhotoRecord } from '@/lib/model/types'
import { getPhotos } from '@/lib/storage/albums'
import { firstPagePreview } from './cardPreview'

interface Props {
  album: Album
  onDelete(album: Album): void
}

export const UNTITLED = '제목 없는 앨범'

function formatDay(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

/** A sheet on the desk: the album's real first page, drawn with its own size preset, title underneath. */
export function AlbumCard({ album, onDelete }: Props) {
  const [photos, setPhotos] = useState<PhotoRecord[]>([])
  const [thumbUrls, setThumbUrls] = useState<Record<string, string>>({})
  const preview = useMemo(
    () => firstPagePreview(photos, album.photoOrder, album.sizePreset),
    [photos, album.photoOrder, album.sizePreset],
  )

  useEffect(() => {
    let cancelled = false
    getPhotos(album.id).then((list) => {
      if (!cancelled) setPhotos(list)
    })
    return () => {
      cancelled = true
    }
  }, [album.id, album.updatedAt])

  // Object URLs only for the photos that appear on the first page.
  useEffect(() => {
    if (!preview) {
      setThumbUrls({})
      return
    }
    const urls: Record<string, string> = {}
    for (const placed of preview.page.photos) {
      const rec = photos.find((p) => p.id === placed.id)
      if (rec) urls[placed.id] = URL.createObjectURL(rec.thumbBlob)
    }
    setThumbUrls(urls)
    return () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u))
  }, [preview, photos])

  const previewPhotos = useMemo(() => {
    const out: Record<string, PreviewPhoto> = {}
    for (const p of photos) out[p.id] = { thumbUrl: thumbUrls[p.id] ?? '', capturedAt: p.capturedAt, comment: p.comment }
    return out
  }, [photos, thumbUrls])

  return (
    <article className="group relative">
      <Link
        to={`/album/${album.id}`}
        className="paper block aspect-[210/297] overflow-hidden transition-shadow outline-none hover:paper-lift focus-visible:ring-3 focus-visible:ring-ring/50"
        aria-label={`${album.title || UNTITLED} 열기`}
      >
        {preview && (
          <PageSvg
            page={preview.page}
            pageCount={preview.pageCount}
            title={album.title}
            photos={previewPhotos}
            metrics={metricsFor(album.sizePreset, album.binding)}
            measurer={null}
            className=""
          />
        )}
      </Link>
      <div className="mt-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{album.title || UNTITLED}</h3>
          <p className="text-xs text-muted-foreground">
            사진 {photos.length}장 · {PRESET_LABELS[album.sizePreset]}
            {album.binding !== 'none' && ` · ${BINDING_LABELS[album.binding]}`} · {formatDay(album.updatedAt)}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-sm" aria-label="앨범 메뉴" />}
          >
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem variant="destructive" onClick={() => onDelete(album)}>
              <Trash2Icon /> 앨범 삭제
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  )
}
