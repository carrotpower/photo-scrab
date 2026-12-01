import { describe, it, expect } from 'vitest'
import type { PhotoRecord } from '@/lib/model/types'
import { firstPagePreview } from './cardPreview'

const rec = (id: string, width: number, height: number): PhotoRecord => ({
  id,
  albumId: 'a',
  printBlob: new Blob(),
  thumbBlob: new Blob(),
  width,
  height,
  capturedAt: null,
  comment: '',
  originalName: `${id}.jpg`,
  selectionIndex: 0,
})

describe('firstPagePreview', () => {
  const photos = [rec('p1', 400, 300), rec('p2', 400, 300), rec('p3', 400, 300), rec('p4', 400, 300)]

  it('lays out the first page with the album preset: normal fits four landscapes, large two', () => {
    expect(firstPagePreview(photos, ['p1', 'p2', 'p3', 'p4'], 'normal')!.page.photos).toHaveLength(4)
    expect(firstPagePreview(photos, ['p1', 'p2', 'p3', 'p4'], 'large')!.page.photos).toHaveLength(2)
  })

  it('follows photoOrder and reports the page count', () => {
    const out = firstPagePreview(photos, ['p4', 'p3', 'p2', 'p1'], 'large')!
    expect(out.page.photos.map((p) => p.id)).toEqual(['p4', 'p3'])
    expect(out.pageCount).toBe(2)
  })

  it('returns null for an album without photos', () => {
    expect(firstPagePreview([], [], 'normal')).toBeNull()
  })
})
