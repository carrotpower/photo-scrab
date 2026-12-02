import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import type { ImportedPhoto } from '@/lib/model/types'
import { db } from './db'
import {
  createAlbum,
  listAlbums,
  getAlbum,
  updateAlbum,
  deleteAlbum,
  getPhotos,
  addPhotos,
  updatePhoto,
  removePhoto,
  resortByTime,
} from './albums'

const blob = () => new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' })
const imp = (name: string, capturedAt: string | null): ImportedPhoto => ({
  printBlob: blob(),
  thumbBlob: blob(),
  width: 4,
  height: 3,
  capturedAt,
  originalName: name,
})

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('albums storage', () => {
  it('creates album and adds photos in time order', async () => {
    const a = await createAlbum('경주', 'normal')
    expect(a.title).toBe('경주')
    expect(a.sizePreset).toBe('normal')
    expect(a.photoOrder).toEqual([])
    expect(a.manuallyOrdered).toBe(false)
    await addPhotos(a.id, [imp('b.jpg', '2026-11-14T12:00:00'), imp('a.jpg', '2026-11-14T09:00:00'), imp('n.jpg', null)])
    const photos = await getPhotos(a.id)
    expect(photos.map((p) => p.originalName)).toEqual(['a.jpg', 'b.jpg', 'n.jpg'])
    expect(photos.map((p) => p.selectionIndex)).toEqual([1, 0, 2])
    expect(photos[0].comment).toBe('')
    expect(photos[0].albumId).toBe(a.id)
  })

  it('manual reorder sticks; later additions append', async () => {
    const a = await createAlbum('t', 'normal')
    const [p1, p2] = await addPhotos(a.id, [imp('1', '2026-01-01T00:00:00'), imp('2', '2026-01-02T00:00:00')])
    await updateAlbum(a.id, { photoOrder: [p2.id, p1.id], manuallyOrdered: true })
    const [p3] = await addPhotos(a.id, [imp('3', '2025-12-31T00:00:00')])
    expect(p3.selectionIndex).toBe(2)
    expect((await getAlbum(a.id))!.photoOrder).toEqual([p2.id, p1.id, p3.id])
    await resortByTime(a.id)
    const after = (await getAlbum(a.id))!
    expect(after.photoOrder).toEqual([p3.id, p1.id, p2.id])
    expect(after.manuallyOrdered).toBe(false)
  })

  it('updatePhoto changes comment and date', async () => {
    const a = await createAlbum('t', 'normal')
    const [p1] = await addPhotos(a.id, [imp('1', null)])
    await updatePhoto(p1.id, { comment: '첨성대', capturedAt: '2026-11-14T10:00:00' })
    const [stored] = await getPhotos(a.id)
    expect(stored.comment).toBe('첨성대')
    expect(stored.capturedAt).toBe('2026-11-14T10:00:00')
  })

  it('removePhoto and deleteAlbum clean up', async () => {
    const a = await createAlbum('t', 'normal')
    const [p1, p2] = await addPhotos(a.id, [imp('1', null), imp('2', null)])
    await removePhoto(a.id, p1.id)
    expect((await getPhotos(a.id)).map((p) => p.id)).toEqual([p2.id])
    expect((await getAlbum(a.id))!.photoOrder).toEqual([p2.id])
    await deleteAlbum(a.id)
    expect(await listAlbums()).toEqual([])
    expect(await db.photos.count()).toBe(0)
  })

  it('listAlbums returns most recently updated first and updateAlbum bumps updatedAt', async () => {
    const a = await createAlbum('first', 'normal')
    await new Promise((r) => setTimeout(r, 5))
    const b = await createAlbum('second', 'small')
    expect((await listAlbums()).map((x) => x.title)).toEqual(['second', 'first'])
    await new Promise((r) => setTimeout(r, 5))
    await updateAlbum(a.id, { title: 'first!' })
    expect((await listAlbums()).map((x) => x.title)).toEqual(['first!', 'second'])
    expect((await getAlbum(b.id))!.sizePreset).toBe('small')
  })
})

describe('photo bytes on disk', () => {
  it('stores JPEG bytes as ArrayBuffers (Safari cannot keep Blobs in IndexedDB) and reads them back as Blobs', async () => {
    const a = await createAlbum('바이트', 'normal')
    const [rec] = await addPhotos(a.id, [imp('a.jpg', null)])
    const raw = (await db.photos.get(rec.id)) as unknown as Record<string, unknown>
    expect(raw.printBytes).toBeInstanceOf(ArrayBuffer)
    expect(raw.thumbBytes).toBeInstanceOf(ArrayBuffer)
    expect(raw.printBlob).toBeUndefined()
    const [back] = await getPhotos(a.id)
    expect(back.printBlob).toBeInstanceOf(Blob)
    expect(back.printBlob.type).toBe('image/jpeg')
    expect(new Uint8Array(await back.printBlob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
    expect(rec.printBlob).toBeInstanceOf(Blob) // the records handed back from addPhotos are app-side too
  })

  it('still reads records an older version stored with Blobs', async () => {
    const a = await createAlbum('옛날', 'normal')
    const legacy = {
      id: 'old-1',
      albumId: a.id,
      printBlob: blob(),
      thumbBlob: blob(),
      width: 4,
      height: 3,
      capturedAt: null,
      comment: '',
      originalName: 'old.jpg',
      selectionIndex: 0,
    }
    await db.photos.add(legacy as never)
    await updateAlbum(a.id, { photoOrder: ['old-1'] })
    const [back] = await getPhotos(a.id)
    expect(back.printBlob).toBeInstanceOf(Blob)
    expect(back.printBlob.size).toBe(3)
  })
})

describe('binding setting', () => {
  it('defaults to none and is stored when chosen', async () => {
    const a = await createAlbum('t', 'normal')
    expect(a.binding).toBe('none')
    const b = await createAlbum('bound', 'normal', 'double')
    expect((await getAlbum(b.id))!.binding).toBe('double')
    await updateAlbum(a.id, { binding: 'single' })
    expect((await getAlbum(a.id))!.binding).toBe('single')
  })

  it('an album saved before the setting existed reads as none', async () => {
    const now = new Date().toISOString()
    await db.albums.add({ id: 'old', title: '옛날', sizePreset: 'normal', photoOrder: [], manuallyOrdered: false, createdAt: now, updatedAt: now } as never)
    expect((await getAlbum('old'))!.binding).toBe('none')
    expect((await listAlbums())[0].binding).toBe('none')
  })
})

describe('cover settings', () => {
  it('default to no photo, automatic period and an empty line; an old record reads the same', async () => {
    const a = await createAlbum('t', 'normal')
    expect(a.cover).toEqual({ photoId: null, period: null, line: '' })
    const now = new Date().toISOString()
    await db.albums.add({ id: 'old', title: '옛날', sizePreset: 'normal', photoOrder: [], manuallyOrdered: false, createdAt: now, updatedAt: now } as never)
    expect((await getAlbum('old'))!.cover).toEqual({ photoId: null, period: null, line: '' })
  })

  it('are saved by updateAlbum, and removing the cover photo clears the choice', async () => {
    const a = await createAlbum('t', 'normal')
    const [p] = await addPhotos(a.id, [imp('1', null)])
    await updateAlbum(a.id, { cover: { photoId: p.id, period: '2026년 11월', line: '서연이' } })
    expect((await getAlbum(a.id))!.cover).toEqual({ photoId: p.id, period: '2026년 11월', line: '서연이' })
    await removePhoto(a.id, p.id)
    expect((await getAlbum(a.id))!.cover.photoId).toBeNull()
    expect((await getAlbum(a.id))!.cover.line).toBe('서연이')
  })
})
