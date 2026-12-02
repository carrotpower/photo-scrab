import { create } from 'zustand'
import { layoutAlbum, type Page, type PhotoAspect } from '@/lib/layout'
import { importFiles, type ImportProgress, type ImportResult } from '@/lib/image/import'
import type { Album, Binding, CoverSettings, PhotoRecord, SizePreset } from '@/lib/model/types'
import {
  addPhotos,
  getAlbum,
  getPhotos,
  removePhoto as removePhotoRecord,
  resortByTime as resortAlbumByTime,
  updateAlbum,
  updatePhoto,
} from '@/lib/storage/albums'

export interface EditorState {
  album: Album | null
  photos: PhotoRecord[]
  thumbUrls: Record<string, string>
  loading: boolean
  load(albumId: string): Promise<void>
  unload(): void
  setTitle(title: string): void
  setPreset(p: SizePreset): void
  setBinding(b: Binding): void
  /** Merge a change into the cover settings (saved after a short pause, like the title). */
  setCover(patch: Partial<CoverSettings>): void
  reorder(fromIndex: number, toIndex: number): void
  updateComment(id: string, comment: string): void
  setCapturedAt(id: string, v: string | null): void
  removePhoto(id: string): Promise<void>
  addFiles(files: File[], onProgress: (p: ImportProgress) => void): Promise<ImportResult>
  resortByTime(): Promise<void>
}

const SAVE_DEBOUNCE_MS = 300

const canObjectUrl = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'

function debouncer() {
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  return (key: string, fn: () => void) => {
    const t = timers.get(key)
    if (t) clearTimeout(t)
    timers.set(
      key,
      setTimeout(() => {
        timers.delete(key)
        fn()
      }, SAVE_DEBOUNCE_MS),
    )
  }
}
const debounce = debouncer()

function orderPhotos(order: string[], photos: PhotoRecord[]): PhotoRecord[] {
  const byId = new Map(photos.map((p) => [p.id, p]))
  return order.flatMap((id) => {
    const p = byId.get(id)
    return p ? [p] : []
  })
}

function revokeAll(urls: Record<string, string>) {
  if (!canObjectUrl) return
  for (const u of Object.values(urls)) URL.revokeObjectURL(u)
}

export const useEditorStore = create<EditorState>((set, get) => ({
  album: null,
  photos: [],
  thumbUrls: {},
  loading: false,

  async load(albumId) {
    get().unload()
    set({ loading: true })
    const album = await getAlbum(albumId)
    if (!album) {
      set({ loading: false, album: null, photos: [] })
      return
    }
    const photos = await getPhotos(albumId)
    const thumbUrls: Record<string, string> = {}
    if (canObjectUrl) for (const p of photos) thumbUrls[p.id] = URL.createObjectURL(p.thumbBlob)
    set({ album, photos, thumbUrls, loading: false })
  },

  unload() {
    revokeAll(get().thumbUrls)
    set({ album: null, photos: [], thumbUrls: {}, loading: false })
  },

  setTitle(title) {
    const album = get().album
    if (!album) return
    set({ album: { ...album, title } })
    debounce(`title:${album.id}`, () => void updateAlbum(album.id, { title }))
  },

  setPreset(sizePreset) {
    const album = get().album
    if (!album) return
    set({ album: { ...album, sizePreset } })
    void updateAlbum(album.id, { sizePreset })
  },

  setBinding(binding) {
    const album = get().album
    if (!album) return
    set({ album: { ...album, binding } })
    void updateAlbum(album.id, { binding })
  },

  setCover(patch) {
    const album = get().album
    if (!album) return
    const cover = { ...album.cover, ...patch }
    set({ album: { ...album, cover } })
    debounce(`cover:${album.id}`, () => void updateAlbum(album.id, { cover }))
  },

  reorder(fromIndex, toIndex) {
    const album = get().album
    if (!album || fromIndex === toIndex) return
    const photoOrder = [...album.photoOrder]
    const [moved] = photoOrder.splice(fromIndex, 1)
    photoOrder.splice(toIndex, 0, moved)
    set({ album: { ...album, photoOrder, manuallyOrdered: true }, photos: orderPhotos(photoOrder, get().photos) })
    void updateAlbum(album.id, { photoOrder, manuallyOrdered: true })
  },

  updateComment(id, comment) {
    set({ photos: get().photos.map((p) => (p.id === id ? { ...p, comment } : p)) })
    debounce(`comment:${id}`, () => void updatePhoto(id, { comment }))
  },

  setCapturedAt(id, capturedAt) {
    set({ photos: get().photos.map((p) => (p.id === id ? { ...p, capturedAt } : p)) })
    void updatePhoto(id, { capturedAt })
  },

  async removePhoto(id) {
    const album = get().album
    if (!album) return
    const photoOrder = album.photoOrder.filter((x) => x !== id)
    const thumbUrls = { ...get().thumbUrls }
    if (canObjectUrl && thumbUrls[id]) URL.revokeObjectURL(thumbUrls[id])
    delete thumbUrls[id]
    const cover = album.cover.photoId === id ? { ...album.cover, photoId: null } : album.cover
    set({ album: { ...album, photoOrder, cover }, photos: get().photos.filter((p) => p.id !== id), thumbUrls })
    await removePhotoRecord(album.id, id)
  },

  async addFiles(files, onProgress) {
    const album = get().album
    if (!album) return { photos: [], skipped: files.map((f) => f.name) }
    const result = await importFiles(files, onProgress)
    if (result.photos.length > 0) {
      await addPhotos(album.id, result.photos)
      const fresh = await getAlbum(album.id)
      const photos = await getPhotos(album.id)
      const thumbUrls = { ...get().thumbUrls }
      if (canObjectUrl) for (const p of photos) if (!thumbUrls[p.id]) thumbUrls[p.id] = URL.createObjectURL(p.thumbBlob)
      // keep in-memory title edits that may not have been flushed yet
      set({ album: fresh ? { ...fresh, title: get().album?.title ?? fresh.title } : album, photos, thumbUrls })
    }
    return result
  },

  async resortByTime() {
    const album = get().album
    if (!album) return
    await resortAlbumByTime(album.id)
    const fresh = await getAlbum(album.id)
    if (!fresh) return
    set({ album: { ...fresh, title: get().album?.title ?? fresh.title }, photos: orderPhotos(fresh.photoOrder, get().photos) })
  },
}))

let pagesCache: { key: string; pages: Page[] } | null = null
const NO_PAGES: Page[] = []

/** Pages for the current album; memoised on photo order, aspects, preset and binding (stable reference for selectors). */
export function selectPages(s: EditorState): Page[] {
  if (!s.album) return NO_PAGES
  const aspects: PhotoAspect[] = s.photos.map((p) => ({ id: p.id, aspect: p.width / p.height }))
  const key = `${s.album.sizePreset}|${s.album.binding}|${aspects.map((a) => `${a.id}:${a.aspect.toFixed(4)}`).join(',')}`
  if (pagesCache && pagesCache.key === key) return pagesCache.pages
  const pages = layoutAlbum(aspects, s.album.sizePreset, s.album.binding)
  pagesCache = { key, pages }
  return pages
}
