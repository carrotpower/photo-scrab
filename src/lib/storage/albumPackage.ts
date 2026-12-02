import { strToU8, strFromU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { DEFAULT_COVER, type Album, type Binding, type CoverSettings, type PhotoRecord, type SizePreset } from '@/lib/model/types'
import { db, fromStored, newId, nowIso, readPhotoBytes, toStored } from './db'

export const PACKAGE_SCHEMA_VERSION = 1

interface PackagePhoto {
  id: string
  width: number
  height: number
  capturedAt: string | null
  comment: string
  originalName: string
  selectionIndex: number
}

interface PackageJson {
  schemaVersion: number
  album: Pick<Album, 'title' | 'sizePreset' | 'photoOrder' | 'manuallyOrdered'> & Partial<Pick<Album, 'binding' | 'cover'>>
  photos: PackagePhoto[]
}

const SIZE_PRESETS: SizePreset[] = ['normal', 'large', 'small', 'xlarge']
const BINDINGS: Binding[] = ['none', 'single', 'double']

/** Cover settings from a package, with the cover photo mapped to its new id; anything odd falls back to the default. */
function readCover(raw: Partial<CoverSettings> | undefined, idMap: Map<string, string>): CoverSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_COVER }
  return {
    photoId: typeof raw.photoId === 'string' ? (idMap.get(raw.photoId) ?? null) : null,
    period: typeof raw.period === 'string' ? raw.period : null,
    line: typeof raw.line === 'string' ? raw.line : '',
  }
}

/** One album as a zip: album.json + photos/<id>.jpg + thumbs/<id>.jpg. */
export async function exportAlbumPackage(albumId: string): Promise<Blob> {
  const album = await db.albums.get(albumId)
  if (!album) throw new Error(`album not found: ${albumId}`)
  const photos = (await db.photos.where('albumId').equals(albumId).toArray()).map(fromStored)

  const json: PackageJson = {
    schemaVersion: PACKAGE_SCHEMA_VERSION,
    album: {
      title: album.title,
      sizePreset: album.sizePreset,
      binding: album.binding ?? 'none',
      cover: album.cover ?? DEFAULT_COVER,
      photoOrder: album.photoOrder,
      manuallyOrdered: album.manuallyOrdered,
    },
    photos: photos.map((p) => ({
      id: p.id,
      width: p.width,
      height: p.height,
      capturedAt: p.capturedAt,
      comment: p.comment,
      originalName: p.originalName,
      selectionIndex: p.selectionIndex,
    })),
  }

  const files: Zippable = { 'album.json': strToU8(JSON.stringify(json)) }
  for (const p of photos) {
    files[`photos/${p.id}.jpg`] = [new Uint8Array(await p.printBlob.arrayBuffer()), { level: 0 }]
    files[`thumbs/${p.id}.jpg`] = [new Uint8Array(await p.thumbBlob.arrayBuffer()), { level: 0 }]
  }
  return new Blob([zipSync(files)], { type: 'application/zip' })
}

/**
 * Restore an album from a package as a brand-new album (fresh ids). The whole
 * package is validated in memory first; nothing is written unless it is complete.
 */
export async function importAlbumPackage(blob: Blob): Promise<Album> {
  const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()))
  const jsonBytes = entries['album.json']
  if (!jsonBytes) throw new Error('album.json missing')
  const json = JSON.parse(strFromU8(jsonBytes)) as Partial<PackageJson>
  if (json.schemaVersion !== PACKAGE_SCHEMA_VERSION) {
    throw new Error(`unsupported package schema version: ${String(json.schemaVersion)}`)
  }
  if (!json.album || !Array.isArray(json.photos)) throw new Error('album.json malformed')
  const sizePreset = SIZE_PRESETS.includes(json.album.sizePreset) ? json.album.sizePreset : 'normal'
  const binding = json.album.binding && BINDINGS.includes(json.album.binding) ? json.album.binding : 'none'

  const idMap = new Map<string, string>()
  const records: PhotoRecord[] = []
  const albumId = newId()
  for (const p of json.photos) {
    const print = entries[`photos/${p.id}.jpg`]
    const thumb = entries[`thumbs/${p.id}.jpg`]
    if (!print || !thumb) throw new Error(`photo files missing for ${p.id}`)
    const id = newId()
    idMap.set(p.id, id)
    records.push({
      id,
      albumId,
      printBlob: new Blob([print], { type: 'image/jpeg' }),
      thumbBlob: new Blob([thumb], { type: 'image/jpeg' }),
      width: p.width,
      height: p.height,
      capturedAt: p.capturedAt ?? null,
      comment: p.comment ?? '',
      originalName: p.originalName ?? '',
      selectionIndex: p.selectionIndex ?? 0,
    })
  }
  const order = Array.isArray(json.album.photoOrder) ? json.album.photoOrder : []
  const photoOrder = order.flatMap((oldId) => {
    const id = idMap.get(oldId)
    return id ? [id] : []
  })
  for (const r of records) if (!photoOrder.includes(r.id)) photoOrder.push(r.id)
  const cover = readCover(json.album.cover, idMap)

  const now = nowIso()
  const album: Album = {
    id: albumId,
    title: json.album.title ?? '',
    sizePreset,
    binding,
    cover,
    photoOrder,
    manuallyOrdered: Boolean(json.album.manuallyOrdered),
    createdAt: now,
    updatedAt: now,
  }
  const bytes = await readPhotoBytes(records) // before the transaction, see readPhotoBytes
  await db.transaction('rw', db.albums, db.photos, async () => {
    await db.photos.bulkAdd(records.map((r, i) => toStored(r, bytes[i])))
    await db.albums.add(album)
  })
  return album
}
