import Dexie, { type Table } from 'dexie'
import type { Album, PhotoRecord } from '@/lib/model/types'

/**
 * What actually sits in IndexedDB: JPEG bytes as ArrayBuffers. Safari/WebKit
 * fails to store Blobs ("Error preparing Blob/File data to be stored in object
 * store"), so Blobs exist only app-side. Records written before this change
 * still carry `printBlob`/`thumbBlob` and are read as they are.
 */
export interface StoredPhoto extends Omit<PhotoRecord, 'printBlob' | 'thumbBlob'> {
  printBytes?: ArrayBuffer
  thumbBytes?: ArrayBuffer
  printBlob?: Blob
  thumbBlob?: Blob
}

const JPEG = 'image/jpeg'

export interface PhotoBytes {
  printBytes: ArrayBuffer
  thumbBytes: ArrayBuffer
}

/**
 * Read the JPEG bytes of app-side photos. Call this BEFORE opening a Dexie
 * transaction: awaiting a non-IndexedDB promise inside one lets WebKit commit
 * the transaction early ("TransactionInactiveError").
 */
export function readPhotoBytes(photos: ReadonlyArray<Pick<PhotoRecord, 'printBlob' | 'thumbBlob'>>): Promise<PhotoBytes[]> {
  return Promise.all(
    photos.map(async (p) => ({ printBytes: await p.printBlob.arrayBuffer(), thumbBytes: await p.thumbBlob.arrayBuffer() })),
  )
}

export function toStored(p: PhotoRecord, bytes: PhotoBytes): StoredPhoto {
  const { printBlob, thumbBlob, ...rest } = p
  return { ...rest, ...bytes }
}

export function fromStored(s: StoredPhoto): PhotoRecord {
  const { printBytes, thumbBytes, printBlob, thumbBlob, ...rest } = s
  return {
    ...rest,
    printBlob: printBlob ?? new Blob([printBytes ?? new ArrayBuffer(0)], { type: JPEG }),
    thumbBlob: thumbBlob ?? new Blob([thumbBytes ?? new ArrayBuffer(0)], { type: JPEG }),
  }
}

export class AppDB extends Dexie {
  albums!: Table<Album, string>
  photos!: Table<StoredPhoto, string>

  constructor() {
    super('photo-scrab')
    this.version(1).stores({
      albums: 'id, updatedAt',
      photos: 'id, albumId',
    })
  }
}

export const db = new AppDB()

export const newId = (): string => crypto.randomUUID()

export const nowIso = (): string => new Date().toISOString()
