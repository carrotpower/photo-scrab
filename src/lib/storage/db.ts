import Dexie, { type Table } from 'dexie'
import type { Album, PhotoRecord } from '@/lib/model/types'

export class AppDB extends Dexie {
  albums!: Table<Album, string>
  photos!: Table<PhotoRecord, string>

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
