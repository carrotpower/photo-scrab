import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { strToU8, zipSync, unzipSync } from 'fflate'
import type { ImportedPhoto } from '@/lib/model/types'
import { db } from './db'
import { createAlbum, addPhotos, updatePhoto, updateAlbum, getPhotos, listAlbums } from './albums'
import { exportAlbumPackage, importAlbumPackage, PACKAGE_SCHEMA_VERSION } from './albumPackage'

const blob = (...bytes: number[]) => new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' })
const imp = (name: string, capturedAt: string | null, seed = 1): ImportedPhoto => ({
  printBlob: blob(seed, 2, 3),
  thumbBlob: blob(seed, 9),
  width: 4,
  height: 3,
  capturedAt,
  originalName: name,
})

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('album package', () => {
  it('round-trips an album with new ids and same content', async () => {
    const a = await createAlbum('경주 여행', 'xlarge', 'double')
    const [p1, p2] = await addPhotos(a.id, [imp('1', '2026-11-14T09:00:00', 1), imp('2', null, 2)])
    await updatePhoto(p1.id, { comment: '첨성대 앞' })
    await updateAlbum(a.id, { photoOrder: [p2.id, p1.id], manuallyOrdered: true, cover: { photoId: p1.id, period: null, line: '서연이' } })

    const zip = await exportAlbumPackage(a.id)
    expect(zip.type).toBe('application/zip')
    const entries = unzipSync(new Uint8Array(await zip.arrayBuffer()))
    expect(Object.keys(entries).sort()).toEqual(
      ['album.json', `photos/${p1.id}.jpg`, `photos/${p2.id}.jpg`, `thumbs/${p1.id}.jpg`, `thumbs/${p2.id}.jpg`].sort(),
    )
    expect(JSON.parse(new TextDecoder().decode(entries['album.json'])).schemaVersion).toBe(PACKAGE_SCHEMA_VERSION)

    const b = await importAlbumPackage(zip)
    expect(b.id).not.toBe(a.id)
    expect(b.title).toBe('경주 여행')
    expect(b.sizePreset).toBe('xlarge')
    expect(b.binding).toBe('double')
    expect(b.manuallyOrdered).toBe(true)
    expect(b.photoOrder).toHaveLength(2)
    expect(b.photoOrder).not.toContain(p1.id)

    const photos = await getPhotos(b.id)
    expect(photos.map((p) => p.originalName)).toEqual(['2', '1'])
    // the cover photo follows the photo's new id
    expect(b.cover).toEqual({ photoId: photos[1].id, period: null, line: '서연이' })
    expect(photos[1].comment).toBe('첨성대 앞')
    expect(photos[1].capturedAt).toBe('2026-11-14T09:00:00')
    expect(photos[0].capturedAt).toBeNull()
    expect(photos[1].width).toBe(4)
    expect(new Uint8Array(await photos[1].printBlob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
    expect(new Uint8Array(await photos[0].thumbBlob.arrayBuffer())).toEqual(new Uint8Array([2, 9]))
    expect(photos[0].printBlob.type).toBe('image/jpeg')
    expect(await listAlbums()).toHaveLength(2)
  })

  it('rejects a corrupted zip without leaving an album behind', async () => {
    await expect(importAlbumPackage(new Blob([new Uint8Array([1, 2, 3, 4])]))).rejects.toThrow()
    expect(await listAlbums()).toEqual([])
    expect(await db.photos.count()).toBe(0)
  })

  it('rejects an unknown schema version', async () => {
    const bad = zipSync({ 'album.json': strToU8(JSON.stringify({ schemaVersion: 99, album: {}, photos: [] })) })
    await expect(importAlbumPackage(new Blob([bad]))).rejects.toThrow(/schema/i)
    expect(await listAlbums()).toEqual([])
  })

  it('rejects a package whose photo file is missing', async () => {
    const json = {
      schemaVersion: PACKAGE_SCHEMA_VERSION,
      album: { title: 't', sizePreset: 'normal', photoOrder: ['x'], manuallyOrdered: false },
      photos: [{ id: 'x', width: 4, height: 3, capturedAt: null, comment: '', originalName: 'x.jpg', selectionIndex: 0 }],
    }
    const bad = zipSync({ 'album.json': strToU8(JSON.stringify(json)) })
    await expect(importAlbumPackage(new Blob([bad]))).rejects.toThrow()
    expect(await listAlbums()).toEqual([])
  })
})

describe('album package binding', () => {
  it('a package written before the setting existed imports as none', async () => {
    const json = {
      schemaVersion: PACKAGE_SCHEMA_VERSION,
      album: { title: 't', sizePreset: 'normal', photoOrder: [], manuallyOrdered: false },
      photos: [],
    }
    const zip = zipSync({ 'album.json': strToU8(JSON.stringify(json)) })
    const b = await importAlbumPackage(new Blob([zip]))
    expect(b.binding).toBe('none')
    expect(b.cover).toEqual({ photoId: null, period: null, line: '' })
  })
})
