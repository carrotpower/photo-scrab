import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MoreHorizontalIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { Album } from '@/lib/model/types'
import { getPhotos } from '@/lib/storage/albums'

interface Props {
  album: Album
  onDelete(album: Album): void
}

export const UNTITLED = '제목 없는 앨범'

function formatDay(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

/** A sheet on the desk: A4 proportion, four thumbnails laid out like a page, title underneath. */
export function AlbumCard({ album, onDelete }: Props) {
  const [thumbs, setThumbs] = useState<string[]>([])
  const [count, setCount] = useState(album.photoOrder.length)

  useEffect(() => {
    let urls: string[] = []
    let cancelled = false
    getPhotos(album.id).then((photos) => {
      if (cancelled) return
      urls = photos.slice(0, 4).map((p) => URL.createObjectURL(p.thumbBlob))
      setThumbs(urls)
      setCount(photos.length)
    })
    return () => {
      cancelled = true
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [album.id, album.updatedAt])

  return (
    <article className="group relative">
      <Link
        to={`/album/${album.id}`}
        className="paper block aspect-[210/297] overflow-hidden p-[6%] transition-shadow outline-none hover:paper-lift focus-visible:ring-3 focus-visible:ring-ring/50"
        aria-label={`${album.title || UNTITLED} 열기`}
      >
        <div className="mb-[5%] h-[6%] w-1/2 border-b border-rule" />
        <div className="grid grid-cols-2 gap-[4%]">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="aspect-[4/3] overflow-hidden bg-muted">
              {thumbs[i] && <img src={thumbs[i]} alt="" className="h-full w-full object-cover" />}
            </div>
          ))}
        </div>
      </Link>
      <div className="mt-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{album.title || UNTITLED}</h3>
          <p className="text-xs text-muted-foreground">
            사진 {count}장 · {formatDay(album.updatedAt)}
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
