import { describe, it, expect } from 'vitest'
import { sortByTime, orderAfterAdding } from './ordering'
import type { PhotoTime } from './types'

const t = (id: string, capturedAt: string | null, selectionIndex: number): PhotoTime => ({ id, capturedAt, selectionIndex })

describe('sortByTime', () => {
  it('sorts by capturedAt ascending, undated photos last in selection order', () => {
    expect(
      sortByTime([
        t('c', '2026-11-14T12:00:00', 0),
        t('n2', null, 1),
        t('a', '2026-11-14T09:00:00', 2),
        t('n1', null, 3),
      ]),
    ).toEqual(['a', 'c', 'n2', 'n1'])
  })

  it('ties keep selection order', () => {
    expect(sortByTime([t('b', '2026-01-01T00:00:00', 1), t('a', '2026-01-01T00:00:00', 0)])).toEqual(['a', 'b'])
  })

  it('empty → empty', () => {
    expect(sortByTime([])).toEqual([])
  })
})

describe('orderAfterAdding', () => {
  it('adding to a non-manually-ordered album re-sorts everything', () => {
    const existing = [t('a', '2026-11-14T09:00:00', 0), t('c', '2026-11-14T12:00:00', 1)]
    const added = [t('b', '2026-11-14T10:00:00', 2)]
    expect(orderAfterAdding({ photoOrder: ['a', 'c'], manuallyOrdered: false }, existing, added)).toEqual(['a', 'b', 'c'])
  })

  it('adding to a manually ordered album appends in time order', () => {
    const existing = [t('c', '2026-11-14T12:00:00', 0), t('a', '2026-11-14T09:00:00', 1)]
    const added = [t('y', '2026-11-14T11:00:00', 2), t('x', '2026-11-14T10:00:00', 3)]
    expect(orderAfterAdding({ photoOrder: ['c', 'a'], manuallyOrdered: true }, existing, added)).toEqual(['c', 'a', 'x', 'y'])
  })
})
