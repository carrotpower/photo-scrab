import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import type { ImportedPhoto } from '@/lib/model/types'
import { db } from '@/lib/storage/db'
import { createAlbum, addPhotos, getAlbum, getPhotos } from '@/lib/storage/albums'
import { useEditorStore, selectPages } from './editorStore'

const blob = () => new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' })
const imp = (name: string, capturedAt: string | null, w = 4, h = 3): ImportedPhoto => ({
  printBlob: blob(),
  thumbBlob: blob(),
  width: w,
  height: h,
  capturedAt,
  originalName: name,
})
const settle = () => new Promise((r) => setTimeout(r, 400))

beforeEach(async () => {
  useEditorStore.getState().unload()
  await db.delete()
  await db.open()
})

describe('editorStore', () => {
  it('load → reorder marks manual and persists', async () => {
    const a = await createAlbum('t', 'normal')
    await addPhotos(a.id, [imp('1', '2026-01-01T00:00:00'), imp('2', '2026-01-02T00:00:00')])
    await useEditorStore.getState().load(a.id)
    const before = useEditorStore.getState().album!.photoOrder
    useEditorStore.getState().reorder(1, 0)
    const after = useEditorStore.getState().album!.photoOrder
    expect(after).toEqual([before[1], before[0]])
    expect(useEditorStore.getState().album!.manuallyOrdered).toBe(true)
    await settle()
    const saved = (await getAlbum(a.id))!
    expect(saved.manuallyOrdered).toBe(true)
    expect(saved.photoOrder).toEqual(after)
    expect(selectPages(useEditorStore.getState())[0].photos.map((p) => p.id)).toEqual(after)
  })

  it('setPreset changes layout immediately and persists', async () => {
    const a = await createAlbum('t', 'normal')
    await addPhotos(a.id, [imp('1', null)])
    await useEditorStore.getState().load(a.id)
    useEditorStore.getState().setPreset('small')
    expect(useEditorStore.getState().album!.sizePreset).toBe('small')
    expect(selectPages(useEditorStore.getState())[0].photos[0].photo.h).toBeCloseTo((186 - 10) / (3 * 0.75), 6) // 작게의 1장 줄 상한(78mm)이 1.6배(70mm)보다 커서 그대로
    await settle()
    expect((await getAlbum(a.id))!.sizePreset).toBe('small')
  })

  it('setBinding relays out at once and persists', async () => {
    const a = await createAlbum('t', 'normal')
    await addPhotos(a.id, [imp('1', null)])
    await useEditorStore.getState().load(a.id)
    expect(selectPages(useEditorStore.getState())[0].photos[0].photo.x).toBeCloseTo(12, 6)
    useEditorStore.getState().setBinding('double')
    expect(useEditorStore.getState().album!.binding).toBe('double')
    expect(selectPages(useEditorStore.getState())[0].photos[0].photo.x).toBeCloseTo(20, 6)
    await settle()
    expect((await getAlbum(a.id))!.binding).toBe('double')
  })

  it('setCover merges a change, persists it, and forgets a cover photo that is removed', async () => {
    const a = await createAlbum('t', 'normal')
    const [p] = await addPhotos(a.id, [imp('1', null)])
    await useEditorStore.getState().load(a.id)
    useEditorStore.getState().setCover({ photoId: p.id })
    useEditorStore.getState().setCover({ line: '서연이' })
    expect(useEditorStore.getState().album!.cover).toEqual({ photoId: p.id, period: null, line: '서연이' })
    await settle()
    expect((await getAlbum(a.id))!.cover.line).toBe('서연이')
    await useEditorStore.getState().removePhoto(p.id)
    expect(useEditorStore.getState().album!.cover.photoId).toBeNull()
  })

  it('setTitle and updateComment are debounced but saved', async () => {
    const a = await createAlbum('t', 'normal')
    const [p1] = await addPhotos(a.id, [imp('1', null)])
    await useEditorStore.getState().load(a.id)
    useEditorStore.getState().setTitle('경')
    useEditorStore.getState().setTitle('경주')
    useEditorStore.getState().updateComment(p1.id, '첨성')
    useEditorStore.getState().updateComment(p1.id, '첨성대')
    expect(useEditorStore.getState().album!.title).toBe('경주')
    expect(useEditorStore.getState().photos[0].comment).toBe('첨성대')
    await settle()
    expect((await getAlbum(a.id))!.title).toBe('경주')
    expect((await getPhotos(a.id))[0].comment).toBe('첨성대')
  })

  it('setCapturedAt, removePhoto and resortByTime update state and storage', async () => {
    const a = await createAlbum('t', 'normal')
    const [p1, p2, p3] = await addPhotos(a.id, [
      imp('1', '2026-01-03T00:00:00'),
      imp('2', '2026-01-01T00:00:00'),
      imp('3', null),
    ])
    await useEditorStore.getState().load(a.id)
    expect(useEditorStore.getState().album!.photoOrder).toEqual([p2.id, p1.id, p3.id])
    useEditorStore.getState().setCapturedAt(p3.id, '2026-01-02T00:00:00')
    await settle()
    await useEditorStore.getState().resortByTime()
    expect(useEditorStore.getState().album!.photoOrder).toEqual([p2.id, p3.id, p1.id])
    await useEditorStore.getState().removePhoto(p2.id)
    expect(useEditorStore.getState().photos.map((p) => p.id)).toEqual([p3.id, p1.id])
    expect((await getAlbum(a.id))!.photoOrder).toEqual([p3.id, p1.id])
  })

  it('selectPages is referentially stable while inputs are unchanged', async () => {
    const a = await createAlbum('t', 'normal')
    await addPhotos(a.id, [imp('1', null)])
    await useEditorStore.getState().load(a.id)
    const s = useEditorStore.getState()
    expect(selectPages(s)).toBe(selectPages(s))
    useEditorStore.getState().setTitle('x')
    expect(selectPages(useEditorStore.getState())).toBe(selectPages(s))
  })

  it('empty album → no pages', async () => {
    const a = await createAlbum('t', 'normal')
    await useEditorStore.getState().load(a.id)
    expect(selectPages(useEditorStore.getState())).toEqual([])
  })
})
