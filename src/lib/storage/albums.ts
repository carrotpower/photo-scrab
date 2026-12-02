import { orderAfterAdding, sortByTime } from '@/lib/model/ordering'
import { DEFAULT_COVER, type Album, type Binding, type ImportedPhoto, type PhotoRecord, type SizePreset } from '@/lib/model/types'
import { db, fromStored, newId, nowIso, readPhotoBytes, toStored } from './db'

type AlbumPatch = Partial<Pick<Album, 'title' | 'sizePreset' | 'binding' | 'cover' | 'photoOrder' | 'manuallyOrdered'>>
type PhotoPatch = Partial<Pick<PhotoRecord, 'comment' | 'capturedAt'>>

export async function createAlbum(title: string, sizePreset: SizePreset, binding: Binding = 'none'): Promise<Album> {
  const now = nowIso()
  const album: Album = {
    id: newId(),
    title,
    sizePreset,
    binding,
    cover: { ...DEFAULT_COVER },
    photoOrder: [],
    manuallyOrdered: false,
    createdAt: now,
    updatedAt: now,
  }
  await db.albums.add(album)
  return album
}

/** Albums saved before a field existed come back with its default. */
function withDefaults(a: Album): Album {
  return { ...a, binding: a.binding ?? 'none', cover: a.cover ?? { ...DEFAULT_COVER } }
}

/** All albums, most recently updated first. */
export async function listAlbums(): Promise<Album[]> {
  return (await db.albums.orderBy('updatedAt').reverse().toArray()).map(withDefaults)
}

export async function getAlbum(id: string): Promise<Album | undefined> {
  const a = await db.albums.get(id)
  return a && withDefaults(a)
}

export async function updateAlbum(id: string, patch: AlbumPatch): Promise<void> {
  await db.albums.update(id, { ...patch, updatedAt: nowIso() })
}

export async function deleteAlbum(id: string): Promise<void> {
  await db.transaction('rw', db.albums, db.photos, async () => {
    await db.photos.where('albumId').equals(id).delete()
    await db.albums.delete(id)
  })
}

/** Photos of an album in the album's display order. */
export async function getPhotos(albumId: string): Promise<PhotoRecord[]> {
  const album = await db.albums.get(albumId)
  if (!album) return []
  const records = await db.photos.where('albumId').equals(albumId).toArray()
  const byId = new Map(records.map((p) => [p.id, fromStored(p)]))
  return album.photoOrder.flatMap((id) => {
    const p = byId.get(id)
    return p ? [p] : []
  })
}

/**
 * Store imported photos and place them in the album's order (re-sorting the
 * whole album unless the user has reordered it by hand). Returns the new
 * records in input order.
 */
export async function addPhotos(albumId: string, imported: ImportedPhoto[]): Promise<PhotoRecord[]> {
  const bytes = await readPhotoBytes(imported) // before the transaction, see readPhotoBytes
  return db.transaction('rw', db.albums, db.photos, async () => {
    const album = await db.albums.get(albumId)
    if (!album) throw new Error(`album not found: ${albumId}`)
    const existing = await db.photos.where('albumId').equals(albumId).toArray()
    const nextIndex = existing.reduce((m, p) => Math.max(m, p.selectionIndex + 1), 0)
    const records: PhotoRecord[] = imported.map((p, i) => ({
      id: newId(),
      albumId,
      printBlob: p.printBlob,
      thumbBlob: p.thumbBlob,
      width: p.width,
      height: p.height,
      capturedAt: p.capturedAt,
      comment: '',
      originalName: p.originalName,
      selectionIndex: nextIndex + i,
    }))
    await db.photos.bulkAdd(records.map((r, i) => toStored(r, bytes[i])))
    const photoOrder = orderAfterAdding(album, existing, records)
    await db.albums.update(albumId, { photoOrder, updatedAt: nowIso() })
    return records
  })
}

export async function updatePhoto(id: string, patch: PhotoPatch): Promise<void> {
  await db.transaction('rw', db.albums, db.photos, async () => {
    const photo = await db.photos.get(id)
    if (!photo) return
    await db.photos.update(id, patch)
    await db.albums.update(photo.albumId, { updatedAt: nowIso() })
  })
}

export async function removePhoto(albumId: string, photoId: string): Promise<void> {
  await db.transaction('rw', db.albums, db.photos, async () => {
    const album = await db.albums.get(albumId)
    await db.photos.delete(photoId)
    if (album) {
      const cover = album.cover ?? DEFAULT_COVER
      await db.albums.update(albumId, {
        photoOrder: album.photoOrder.filter((id) => id !== photoId),
        // a removed photo cannot stay the cover photo
        cover: cover.photoId === photoId ? { ...cover, photoId: null } : cover,
        updatedAt: nowIso(),
      })
    }
  })
}

/** Reset the album to chronological order and clear the manual-order flag. */
export async function resortByTime(albumId: string): Promise<void> {
  await db.transaction('rw', db.albums, db.photos, async () => {
    const photos = await db.photos.where('albumId').equals(albumId).toArray()
    await db.albums.update(albumId, { photoOrder: sortByTime(photos), manuallyOrdered: false, updatedAt: nowIso() })
  })
}
